package co.folio.universidad;

import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.*;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

@CapacitorPlugin(name = "FolioDevice")
public class FolioDevice extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @PluginMethod public void recognize(PluginCall call) {
        worker.execute(() -> {
            try {
                byte[] bytes = Base64.decode(call.getString("jpeg", ""), Base64.DEFAULT);
                Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bitmap == null) throw new IOException("Imagen inválida");
                TextRecognizer reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                reader.process(InputImage.fromBitmap(bitmap, 0)).addOnSuccessListener(result -> {
                    JSArray lines = new JSArray();
                    for (Text.TextBlock block : result.getTextBlocks()) for (Text.Line line : block.getLines()) {
                        JSArray words = new JSArray();
                        for (Text.Element e : line.getElements()) {
                            Rect r = e.getBoundingBox();
                            if (r != null) words.put(new JSObject().put("text", e.getText()).put("x0",r.left).put("x1",r.right).put("y0",r.top).put("y1",r.bottom));
                        }
                        lines.put(new JSObject().put("text", line.getText()).put("words",words));
                    }
                    call.resolve(new JSObject().put("lines", lines));
                }).addOnFailureListener(error -> call.reject("No se pudo leer la imagen", error))
                  .addOnCompleteListener(task -> { reader.close(); bitmap.recycle(); });
            } catch (Exception e) { call.reject("No se pudo abrir la imagen", e); }
        });
    }

    @PluginMethod public void prepareUpdate(PluginCall call) {
        String tag = call.getString("tag", "");
        String digest = call.getString("sha256", "");
        if (!tag.matches("v[0-9]+\\.[0-9]+\\.[0-9]+") || !digest.matches("[0-9a-f]{64}")) {
            call.reject("Versión inválida");
            return;
        }
        worker.execute(() -> {
            File directory = new File(getContext().getCacheDir(), "updates");
            File apk = new File(directory, digest + ".apk");
            File partial = new File(directory, "download.part");
            try {
                if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("No hay espacio disponible.");
                // Only a verified and completely written download receives its digest as filename.
                if (!apk.isFile()) {
                    URL url = new URL("https://github.com/3xotiC777/Universidad/releases/download/" + tag + "/Entreclase.apk");
                    URLConnection connection = url.openConnection();
                    connection.setConnectTimeout(15000);
                    connection.setReadTimeout(60000);
                    MessageDigest hash = MessageDigest.getInstance("SHA-256");
                    try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(partial)) {
                        byte[] buffer = new byte[65536];
                        int count;
                        while ((count = in.read(buffer)) != -1) {
                            out.write(buffer, 0, count);
                            hash.update(buffer, 0, count);
                        }
                    }
                    StringBuilder actual = new StringBuilder();
                    for (byte b : hash.digest()) actual.append(String.format(Locale.ROOT, "%02x", b));
                    if (!digest.contentEquals(actual)) {
                        call.reject("La descarga no pasó la verificación. Vuelve a intentarlo.");
                        return;
                    }
                    if (!partial.renameTo(apk)) throw new IOException("No se pudo guardar la descarga.");
                }
                File[] older = directory.listFiles((dir, name) -> name.endsWith(".apk") && !name.equals(apk.getName()));
                if (older != null) for (File file : older) file.delete();
                call.resolve();
            } catch (Exception e) {
                call.reject("No se pudo descargar la actualización. Revisa la conexión y el espacio disponible.", e);
            } finally {
                partial.delete();
            }
        });
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @PluginMethod public void requestInstallPermission(PluginCall call) {
        if (canInstall()) {
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:" + getContext().getPackageName()));
        getActivity().runOnUiThread(() -> {
            try { startActivityForResult(call, settings, "afterInstallPermission"); }
            catch (Exception e) { call.reject("Android no pudo abrir los ajustes de instalación.", e); }
        });
    }

    @ActivityCallback
    private void afterInstallPermission(PluginCall call, ActivityResult result) {
        if (call != null) call.resolve(new JSObject().put("granted", canInstall()));
    }

    @PluginMethod public void openUpdate(PluginCall call) {
        String digest = call.getString("sha256", "");
        if (!digest.matches("[0-9a-f]{64}")) {
            call.reject("Versión inválida");
            return;
        }
        File apk = new File(new File(getContext().getCacheDir(), "updates"), digest + ".apk");
        if (!apk.isFile()) {
            call.reject("La descarga ya no está disponible. Vuelve a intentarlo.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (!getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)) {
                call.resolve(new JSObject().put("status", "inactive"));
                return;
            }
            if (!canInstall()) {
                call.resolve(new JSObject().put("status", "permission"));
                return;
            }
            try {
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent installer = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().startActivity(installer);
                call.resolve(new JSObject().put("status", "opened"));
            } catch (Exception e) { call.reject("Android no pudo abrir el instalador.", e); }
        });
    }
    @Override protected void handleOnDestroy() { worker.shutdown(); }
}
