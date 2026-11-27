package co.folio.universidad;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) {
        registerPlugin(FolioDevice.class);
        super.onCreate(state);
    }
}
