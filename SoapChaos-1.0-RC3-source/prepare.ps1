$ErrorActionPreference='Stop'
$target=Join-Path $PSScriptRoot 'terser21.js'
if(!(Test-Path -LiteralPath $target)){
    Invoke-WebRequest -Uri https://cdn.jsdelivr.net/npm/terser@5.39.0/dist/bundle.min.js -OutFile $target
}
if((Get-FileHash -LiteralPath $target).Hash -ne 'AC4C20A115313612E52B93153165861EC710D2EC0329F27B968110D53DF9C116'){throw 'Terser checksum mismatch'}
Write-Output 'Terser 5.39.0 OK'

