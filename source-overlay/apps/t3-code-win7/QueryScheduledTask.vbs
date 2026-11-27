Option Explicit

If WScript.Arguments.Count <> 1 Then WScript.Quit 87

On Error Resume Next

Dim scheduler, folder, task, enabled
Set scheduler = CreateObject("Schedule.Service")
If Err.Number <> 0 Then WScript.Quit Err.Number
scheduler.Connect
If Err.Number <> 0 Then WScript.Quit Err.Number
Set folder = scheduler.GetFolder("\")
If Err.Number <> 0 Then WScript.Quit Err.Number
Set task = folder.GetTask(WScript.Arguments(0))
If Err.Number <> 0 Then WScript.Quit Err.Number
enabled = task.Enabled
If Err.Number <> 0 Then WScript.Quit Err.Number

If enabled Then
    WScript.StdOut.WriteLine "<Settings><Enabled>true</Enabled></Settings>"
Else
    WScript.StdOut.WriteLine "<Settings><Enabled>false</Enabled></Settings>"
End If
