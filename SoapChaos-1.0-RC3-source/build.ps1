param([string]$Tools="$PSScriptRoot/../sdk/android-15",[string]$Platform="$PSScriptRoot/../android.jar")
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$jdk="$env:JAVA_HOME/bin"
function Invoke-BuildTool($file){ & $file @args; if($LASTEXITCODE){throw "Failed $file"} }
New-Item -ItemType Directory -Force build,build/classes,build/dex | Out-Null
Invoke-BuildTool "node" package.cjs apk
Invoke-BuildTool "$Tools/aapt2.exe" compile --dir res -o build/res.zip
Invoke-BuildTool "$Tools/aapt2.exe" link -I $Platform --manifest AndroidManifest.xml -A build/release-assets -o build/release-base.apk build/res.zip
Invoke-BuildTool "$jdk/javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath $Platform -d build/classes build/Lab.java
Invoke-BuildTool "$jdk/jar.exe" cf build/java.jar -C build/classes .
Invoke-BuildTool "$jdk/java.exe" -cp "$Tools/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $Platform --output build/dex build/java.jar
Invoke-BuildTool "$jdk/jar.exe" uf build/release-base.apk -C build/dex classes.dex
Invoke-BuildTool "$Tools/zipalign.exe" "-f" 4 build/release-base.apk build/aligned.apk
if(!(Test-Path build/test.jks)){Invoke-BuildTool "$jdk/keytool.exe" -genkeypair -keystore build/test.jks -storepass android -keypass android -alias test -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Local Lab Test"}
Invoke-BuildTool "$jdk/java.exe" -jar "$Tools/lib/apksigner.jar" sign --ks build/test.jks --ks-pass pass:android --out build/SoapChaos-1.0.3.apk build/aligned.apk
Invoke-BuildTool "$jdk/java.exe" -jar "$Tools/lib/apksigner.jar" verify --verbose build/SoapChaos-1.0.3.apk
Invoke-BuildTool "$Tools/zipalign.exe" -c 4 build/SoapChaos-1.0.3.apk












