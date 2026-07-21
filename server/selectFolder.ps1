Add-Type -AssemblyName System.Windows.Forms
$FolderBrowser = New-Object System.Windows.Forms.FolderBrowserDialog
$FolderBrowser.Description = "Select Database Directory"
# Bring the dialog to the front by creating a dummy form owner
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$result = $FolderBrowser.ShowDialog($owner)
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
    Write-Output $FolderBrowser.SelectedPath
}
$owner.Dispose()
