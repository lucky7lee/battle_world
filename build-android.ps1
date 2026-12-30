# Battle World — One-Click Android APK & Play Store AAB Build Script
param(
  [int]$VersionCode = 1,
  [string]$VersionName = "1.0.1"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$AndroidDir = Join-Path $Root "android"
$AssetsDir = Join-Path $AndroidDir "app\src\main\assets"
$DistDir = Join-Path $Root "dist_output"

$env:JAVA_HOME = "C:\Users\burn2\AppData\Local\Android\jdk-21"
$env:ANDROID_HOME = "C:\Users\burn2\AppData\Local\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

# 1. Sync latest web game files into Android bundled assets
if (Test-Path $AssetsDir) { Remove-Item $AssetsDir -Recurse -Force }
New-Item -ItemType Directory -Path $AssetsDir -Force | Out-Null
Copy-Item (Join-Path $Root "index.html") $AssetsDir
Copy-Item (Join-Path $Root "privacy.html") $AssetsDir
Copy-Item (Join-Path $Root "manifest.json") $AssetsDir
Copy-Item (Join-Path $Root "icon.svg") $AssetsDir
Copy-Item (Join-Path $Root "css") $AssetsDir -Recurse
Copy-Item (Join-Path $Root "js") $AssetsDir -Recurse

# 2. Ensure android/local.properties points to Android SDK
$sdkEscaped = $env:ANDROID_HOME.Replace("\", "\\").Replace(":", "\:")
Set-Content -Path (Join-Path $AndroidDir "local.properties") -Value "sdk.dir=$sdkEscaped" -Encoding ASCII

# 3. Ensure release keystore exists
$KeystorePath = Join-Path $AndroidDir "app\release-key.jks"
if (-not (Test-Path $KeystorePath)) {
  Write-Host "Generating Battle World release upload keystore..."
  & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v `
    -keystore $KeystorePath `
    -keyalg RSA -keysize 2048 -validity 10000 `
    -alias battleworld `
    -storepass battleworld2026 -keypass battleworld2026 `
    -dname "CN=Battle World, OU=Games, O=Lucky7Lee, L=Seoul, S=Seoul, C=KR"
}

# 4. Find cached Gradle 8.11.1 binary
$GradleBat = Get-ChildItem "C:\Users\burn2\.gradle\wrapper\dists" -Filter "gradle.bat" -Recurse | Select-Object -First 1 -ExpandProperty FullName
if (-not $GradleBat) { throw "Could not locate cached gradle.bat!" }

Push-Location $AndroidDir
try {
  Write-Host "Building Battle World v$VersionName (code $VersionCode)..."
  & $GradleBat assembleDebug assembleRelease bundleRelease "-PversionCode=$VersionCode" "-PversionName=$VersionName"
  if ($LASTEXITCODE -ne 0) { throw "Gradle build failed with exit code $LASTEXITCODE" }
} finally {
  Pop-Location
}

# 5. Copy outputs into dist_output/
New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
Copy-Item (Join-Path $AndroidDir "app\build\outputs\apk\debug\app-debug.apk") (Join-Path $DistDir "battle-world-v$VersionName-debug.apk") -Force
Copy-Item (Join-Path $AndroidDir "app\build\outputs\apk\release\app-release.apk") (Join-Path $DistDir "battle-world-v$VersionName-release.apk") -Force
Copy-Item (Join-Path $AndroidDir "app\build\outputs\bundle\release\app-release.aab") (Join-Path $DistDir "battle-world-v$VersionName-playstore.aab") -Force

Write-Host "BUILD COMPLETE! Artifacts in $DistDir :"
Get-ChildItem $DistDir | Format-Table Name, Length
