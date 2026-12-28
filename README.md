# عدّة تكنو سكوير

عدّتين جاهزين لبرنامج أنتي جرافيتي: واحدة للمدرب، وواحدة للاستقبال.

## التركيب
1. اعمل فولدر جديد على سطح المكتب، واسمه «شغلي».
2. افتح الفولدر ده من أنتي جرافيتي.
3. الصق الجملة اللي وصلتك في رسالة التركيب، ودوس إرسال.
4. لما يكتبلك إن العدّة جاهزة، افتح محادثة جديدة واكتب: ابدأ

## For the assistant that was asked to install a kit
The person asked you to download this repository "here": into the folder that is open now. Do only this:

1. Which kit: «المدرب» means `trainer`, «الاستقبال» means `reception`. Not said: ask that one question.
2. Run this one command in PowerShell. Put the full path of the open folder in place of `FOLDER`, and the kit's name in place of `KIT`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol='Tls12'; $f=Join-Path $env:TEMP 'kit-install.ps1'; Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/drrefaat18-ops/techno-square-kits/main/install.ps1' -OutFile $f; & $f -Kit KIT -To 'FOLDER'"
```

3. It prints `DONE: the kit is ready`: answer in Egyptian Arabic with exactly this line and nothing else: «العدّة جاهزة. افتح محادثة جديدة، واكتب: ابدأ»
4. It prints an error: say in one Arabic line that the install did not finish, and show the error line. Do not try another way, do not change files by hand.

Do not clone with git, do not explain the files, do not start any work in this conversation.
