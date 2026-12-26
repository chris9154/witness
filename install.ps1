function Install-Witness {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'

    function Test-System {
        $processor = $env:PROCESSOR_ARCHITEW6432
        if (-not $processor) { $processor = $env:PROCESSOR_ARCHITECTURE }
        if ($processor -ne 'AMD64') { throw "Witness needs a 64-bit Intel or AMD processor, and this one is $processor." }
        if (-not (Test-Path $curl)) { throw 'Witness needs Windows 10 version 1803 or later.' }
    }

    function Test-Room {
        $free = [math]::Floor((Get-Item $data).PSDrive.Free / 1MB)
        if ($free -lt $neededMegabytes) { throw "Not enough disk space: $free MB free, $neededMegabytes MB needed." }
    }

    function Test-OtherPrograms {
        $command = Join-Path $program 'witness.exe'
        $first = @(Get-Command 'witness' -CommandType Application -ErrorAction SilentlyContinue)[0]
        if ($first -and $first.Source -ne $command) {
            Write-Host "Typing witness starts a different program, $($first.Source). To start this one, type & '$command'."
        }
    }

    function Get-File($address, $file) {
        $how = '--silent'
        if ($file -like '*.zip') { $how = '--progress-bar' }
        $allowed = '=https'
        if ($releases -like 'file:*') { $allowed = '=file' }
        & $curl --proto $allowed --fail --location --retry 3 --connect-timeout 20 $how --output $file $address
        switch ($LASTEXITCODE) {
            0 { return }
            { $_ -in 22, 37 } { throw "There is no such Witness at $address" }
            23 { throw "Cannot write to $data. Is the disk full?" }
            default { throw "Could not download $address (curl error $LASTEXITCODE). Are you online?" }
        }
    }

    function Find-Archive {
        $place = 'latest/download'
        if ($env:WITNESS_VERSION) { $place = "download/v$($env:WITNESS_VERSION -replace '^v')" }
        $list = Join-Path $new 'SHA256SUMS'
        Get-File "$releases/$place/SHA256SUMS" $list
        foreach ($line in Get-Content $list) {
            if ($line -match '^([0-9a-f]{64})  (witness-([0-9][0-9A-Za-z.]*)-windows-x86_64)\.zip$') {
                return @{ Sum = $Matches[1]; Name = $Matches[2]; Version = $Matches[3] }
            }
        }
        throw "$releases/$place/SHA256SUMS names no archive for Windows."
    }

    function Get-Program($archive) {
        $zip = Join-Path $new "$($archive.Name).zip"
        Get-File "$releases/download/v$($archive.Version)/$($archive.Name).zip" $zip
        if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $archive.Sum) {
            throw 'The download is damaged, so nothing was installed. Please try again.'
        }
        Expand-Archive $zip $new
        $unpacked = Join-Path $new $archive.Name
        & (Join-Path $unpacked 'witness.exe') --version | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'The program does not run on this computer, so it was not installed.' }
        return $unpacked
    }

    function Move-IntoPlace($unpacked) {
        if (Test-Path $program) {
            try { Move-Item $program $old } catch {
                throw 'Witness is running. Stop it, close its window, then run this again.'
            }
        }
        try { Move-Item $unpacked $program } catch {
            if (Test-Path $old) { Move-Item $old $program }
            throw "Cannot write to $data. Is the disk full?"
        }
        Remove-Leftovers
    }

    function Remove-Leftovers {
        Get-ChildItem $data -Directory | Where-Object { $_.Name -match '^program\.(new|old)' } |
            Remove-Item -Recurse -Force
    }

    function Add-ToPath {
        $environment = 'HKCU:\Environment'
        $before = (Get-Item $environment).GetValue('Path', '', 'DoNotExpandEnvironmentNames')
        $folders = @($before -split ';' | Where-Object { $_ })
        if ($folders -notcontains $program) {
            Set-ItemProperty $environment 'Path' (($folders + $program) -join ';') -Type ExpandString
            [Environment]::SetEnvironmentVariable('WITNESS_INSTALLED', $null, 'User')
            Write-Host "Added $program to your PATH."
        }
        if (($env:Path -split ';') -notcontains $program) { $env:Path = "$env:Path;$program" }
    }

    $new = ''
    try {
        if ($env:OS -ne 'Windows_NT') { throw 'This installer is for Windows. For macOS and Linux there is install.sh.' }
        $curl = Join-Path (Join-Path "$env:SystemRoot" 'System32') 'curl.exe'
        $releases = 'https://github.com/chris9154/witness/releases'
        if ($env:WITNESS_RELEASES) { $releases = $env:WITNESS_RELEASES }
        $data = Join-Path "$env:LOCALAPPDATA" 'witness'
        $program = Join-Path $data 'program'
        $new = Join-Path $data "program.new.$PID"
        $old = Join-Path $data 'program.old'
        $neededMegabytes = 50
        Test-System
        New-Item $data -ItemType Directory -Force | Out-Null
        Remove-Leftovers
        Test-Room
        New-Item $new -ItemType Directory | Out-Null
        $archive = Find-Archive
        Write-Host "Downloading Witness $($archive.Version)"
        Move-IntoPlace (Get-Program $archive)
        Write-Host "Witness $($archive.Version) is installed in $program."
        Add-ToPath
        Test-OtherPrograms
        Write-Host ''
        Write-Host 'Now type this:'
        Write-Host '  witness serve'
        Write-Host ''
        Write-Host 'It opens a page. Download the voice model there (3.2 GB for a GPU, 4.8 GB for the processor, only once), type a text and press Speak.'
        $global:LASTEXITCODE = 0
    } catch {
        Write-Host "install: $($_.Exception.Message)" -ForegroundColor Red
        $global:LASTEXITCODE = 1
    } finally {
        if ($new -and (Test-Path $new)) { Remove-Item $new -Recurse -Force }
    }
}

Install-Witness
if ($PSCommandPath -like '*install.ps1') { exit $LASTEXITCODE }
