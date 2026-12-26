$ErrorActionPreference='Stop'
[Console]::InputEncoding=[Text.Encoding]::UTF8
$line=[Console]::In.ReadToEnd() | ConvertFrom-Json
Add-Type -AssemblyName System.Speech
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
try{
 $voice=$s.GetInstalledVoices() | Where-Object {$_.Enabled -and $_.VoiceInfo.Gender.ToString() -eq $line.gender -and $_.VoiceInfo.Culture.Name -eq $line.language} | Select-Object -First 1
 if(!$voice){throw ("Requested offline voice is not installed: "+$line.language+" "+$line.gender+". Choose an installed voice or language.")}
 $s.SelectVoice($voice.VoiceInfo.Name)
 $s.Rate=0
 $s.SetOutputToWaveFile([string]$line.output)
 $s.Speak([string]$line.text)
}finally{$s.Dispose()}