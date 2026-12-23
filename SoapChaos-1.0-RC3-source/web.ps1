param([string]$Destination="$PSScriptRoot/build/SoapChaos-1.0-RC3.html")
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
node package.cjs web
if($LASTEXITCODE){throw "Packaging failed"}
if($Destination -ne "$PSScriptRoot/build/SoapChaos-1.0-RC3.html"){Copy-Item build/SoapChaos-1.0-RC3.html -Destination $Destination -Force}


