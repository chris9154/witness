param([string] $Archives = '')
$ErrorActionPreference = 'Stop'
$installer = Get-Content (Join-Path $PSScriptRoot '../../install.ps1') -Raw
$work = Join-Path ([IO.Path]::GetTempPath()) "witness-test-$PID"
$isWindowsItself = $env:OS -eq 'Windows_NT'
$script:registry = '%USERPROFILE%\tools;C:\other'
$script:said = @()
$script:free = 1GB
$script:other = ''

function Get-Item($Path) {
    if ($Path -notlike 'HKCU:*') {
        $drive = New-Object PSObject -Property @{ Free = $script:free }
        return New-Object PSObject -Property @{ PSDrive = $drive }
    }
    $key = New-Object PSObject
    $key | Add-Member ScriptMethod GetValue { param($name, $default, $how) $script:registry }
    $key
}

function Get-Command($Name, $CommandType, $ErrorAction) {
    if ($Name -ne 'witness') { return Microsoft.PowerShell.Core\Get-Command $Name }
    if ($script:other) { New-Object PSObject -Property @{ Source = $script:other } }
}

function Set-ItemProperty($Path, $Name, $Value, $Type) {
    if ($Path -ne 'HKCU:\Environment' -or $Name -ne 'Path' -or $Type -ne 'ExpandString') { throw "wrong key: $Path $Name $Type" }
    $script:registry = $Value
}

function Write-Host($Object, $ForegroundColor) { $script:said += "$Object" }

function Assert($holds, $what) {
    if (-not $holds) {
        $script:said | Out-Default
        throw "FAILED: $what"
    }
}

function Install {
    $script:said = @()
    Invoke-Expression $installer
}

function Test-Said($text) { Assert (($script:said -join "`n").Contains($text)) "it does not say: $text" }

function Assert-Version($version) {
    $first = @(& (Join-Path $program 'witness.exe') --version)[0]
    Assert ($first -eq "witness $version") "the installed program is $first and not $version"
    Assert (@(Get-ChildItem $data -Directory -Filter 'program*').Count -eq 1) 'there are leftovers'
}

function New-Release($version) {
    $name = "witness-$version-windows-x86_64"
    $place = Join-Path $work "releases/download/v$version"
    $folder = Join-Path $work "pack/$name"
    New-Item $place, $folder -ItemType Directory -Force | Out-Null
    Set-Content (Join-Path $folder 'witness.exe') "#!/bin/sh`necho 'witness $version'"
    & chmod +x (Join-Path $folder 'witness.exe')
    Push-Location (Join-Path $work 'pack')
    & bsdtar -a -cf (Join-Path $place "$name.zip") $name
    Pop-Location
    $sum = (Get-FileHash (Join-Path $place "$name.zip")).Hash.ToLower()
    Set-Content (Join-Path $place 'SHA256SUMS') "$sum  $name.zip"
}

try {
    New-Item $work, (Join-Path $work 'releases/latest/download') -ItemType Directory -Force | Out-Null
    if ($isWindowsItself) {
        $list = Get-Content (Join-Path $Archives 'SHA256SUMS')
        $newest = [regex]::Match("$list", 'witness-([0-9.]+)-windows').Groups[1].Value
        $older = $newest
        New-Item (Join-Path $work 'releases/download') -ItemType Directory | Out-Null
        Copy-Item $Archives (Join-Path $work "releases/download/v$newest") -Recurse
    } else {
        $older = '1.2.2'
        $newest = '1.2.3'
        New-Release $older
        New-Release $newest
        $env:OS = 'Windows_NT'
        $env:PROCESSOR_ARCHITECTURE = 'AMD64'
        $env:SystemRoot = Join-Path $work 'system'
        New-Item (Join-Path $env:SystemRoot 'System32') -ItemType Directory | Out-Null
        & ln -s (Get-Command curl).Source (Join-Path $env:SystemRoot 'System32/curl.exe')
    }
    Copy-Item (Join-Path $work "releases/download/v$newest/SHA256SUMS") (Join-Path $work 'releases/latest/download')
    $env:WITNESS_RELEASES = "file:///$($work.Replace('\', '/').TrimStart('/'))/releases"
    $env:LOCALAPPDATA = Join-Path $work 'a home'
    $data = Join-Path $env:LOCALAPPDATA 'witness'
    $program = Join-Path $data 'program'
    $models = Join-Path $data 'models'
    New-Item $models -ItemType Directory -Force | Out-Null
    Set-Content (Join-Path $models 't3.cbw') 'weights'

    $env:WITNESS_VERSION = '9.9.9'
    Install
    Test-Said 'There is no such Witness'
    Assert ($LASTEXITCODE -eq 1) 'a failure has no exit code'
    Assert (-not (Test-Path $program)) 'a refused install left a program'

    $env:WITNESS_VERSION = $older
    Install
    Test-Said "Witness $older is installed"
    Assert ($script:registry -eq "%USERPROFILE%\tools;C:\other;$program") "PATH is now $($script:registry)"
    Assert (($env:Path -split ';') -contains $program) 'this window does not find it'
    Assert-Version $older

    $env:WITNESS_VERSION = ''
    $script:other = 'C:\other\witness.exe'
    Install
    Test-Said 'Typing witness starts a different program, C:\other\witness.exe'
    Test-Said "Witness $newest is installed"
    Assert ($script:registry -eq "%USERPROFILE%\tools;C:\other;$program") 'PATH has it twice'
    Assert ((Get-Content (Join-Path $models 't3.cbw')) -eq 'weights') 'the models are gone'
    Assert-Version $newest

    $zip = Join-Path $work "releases/download/v$newest/witness-$newest-windows-x86_64.zip"
    Add-Content $zip 'x'
    Install
    Test-Said 'The download is damaged'
    Assert-Version $newest

    $env:WITNESS_RELEASES = 'https://127.0.0.1:9/releases'
    Install
    Test-Said 'Are you online?'
    Assert-Version $newest

    $env:WITNESS_RELEASES = 'http://127.0.0.1:9/releases'
    Install
    Test-Said 'curl error 1)'
    Assert-Version $newest

    $script:free = 10MB
    Install
    Test-Said 'Not enough disk space: 10 MB free, 50 MB needed'
    Assert-Version $newest
    $script:free = 1GB

    $env:PROCESSOR_ARCHITECTURE = 'ARM64'
    Install
    Test-Said 'this one is ARM64'
    Assert-Version $newest
    'ok: install.ps1'
} finally {
    Remove-Item $work -Recurse -Force
}
