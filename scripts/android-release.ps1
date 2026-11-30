param([switch]$Publish)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$root = (Get-Location).Path
if (-not $env:JAVA_HOME) { throw 'Define JAVA_HOME con un JDK 21.' }
if (-not $env:ANDROID_HOME) { throw 'Define ANDROID_HOME con el Android SDK.' }
$package = Get-Content -Raw package.json | ConvertFrom-Json
$version = $package.version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Usa una versión x.y.z.' }
$gradle = [IO.File]::ReadAllText("$root/android/app/build.gradle")
if ($gradle -notmatch ('versionName "' + [regex]::Escape($version) + '"')) { throw 'La versión de Gradle debe coincidir con package.json.' }
$keyRoot = Join-Path $env:LOCALAPPDATA 'Folio/Signing'
$keystore = Join-Path $keyRoot 'folio-release.p12'
$protected = Join-Path $keyRoot 'password.dpapi'
if ((Test-Path $keystore) -xor (Test-Path $protected)) { throw 'Restaura la copia de la firma de Folio antes de continuar.' }
if (!(Test-Path $keystore)) {
    if (git tag --list 'v*') { throw 'Ya hay versiones publicadas. Restaura la firma original.' }
    [IO.Directory]::CreateDirectory($keyRoot) | Out-Null
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $env:FOLIO_SIGN_PASSWORD = [Convert]::ToBase64String($bytes)
    (ConvertTo-SecureString $env:FOLIO_SIGN_PASSWORD -AsPlainText -Force | ConvertFrom-SecureString) | Set-Content $protected
    & "$env:JAVA_HOME/bin/keytool.exe" -genkeypair -keystore $keystore -storetype PKCS12 -alias folio -storepass:env FOLIO_SIGN_PASSWORD -keypass:env FOLIO_SIGN_PASSWORD -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Folio Universidad'
    if ($LASTEXITCODE) { throw 'Error creando la firma.' }
}
try {
    $secret = Get-Content $protected | ConvertTo-SecureString
    $env:FOLIO_SIGN_PASSWORD = [System.Net.NetworkCredential]::new('folio',$secret).Password
    npm.cmd run android:sync
    if ($LASTEXITCODE) { throw 'Error compilando la interfaz.' }
    Push-Location android
    try {
        .\gradlew.bat assembleRelease --console=plain
        if ($LASTEXITCODE) { throw 'Falló la compilación Android.' }
    } finally { Pop-Location }
    $buildTools = Get-ChildItem "$env:ANDROID_HOME/build-tools" -Directory | Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } | Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
    $out = [IO.Directory]::CreateDirectory("$root/release").FullName
    & "$($buildTools.FullName)/zipalign.exe" -P 16 -f 4 "$root/android/app/build/outputs/apk/release/app-release-unsigned.apk" "$out/aligned.apk"
    if ($LASTEXITCODE) { throw 'Error alineando APK.' }
    & "$($buildTools.FullName)/apksigner.bat" sign --ks $keystore --ks-key-alias folio --ks-pass env:FOLIO_SIGN_PASSWORD --out "$out/Entreclase.apk" "$out/aligned.apk"
    if ($LASTEXITCODE) { throw 'Error firmando APK.' }
    & "$($buildTools.FullName)/apksigner.bat" verify --verbose "$out/Entreclase.apk"
    if ($LASTEXITCODE) { throw 'Firma inválida.' }
    # Las versiones hasta 1.0.3 solicitan este nombre al actualizar.
    Copy-Item -LiteralPath "$out/Entreclase.apk" -Destination "$out/Folio.apk" -Force
    if ($Publish) {
        gh release create "v$version" "$out/Entreclase.apk" "$out/Folio.apk" --repo 3xotiC777/Universidad --verify-tag --title "Entreclase $version" --generate-notes
        if ($LASTEXITCODE) { throw 'Error creando la publicación.' }
    }
} finally { Remove-Item Env:FOLIO_SIGN_PASSWORD -ErrorAction SilentlyContinue }
