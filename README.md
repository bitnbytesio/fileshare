# FileShare

A zero-dependency local network file sharing tool built with Node.js. Run it on any machine and instantly share files across your local network — no internet required, no accounts, no setup.

**GitHub:** https://github.com/bitnbytesio/fileshare

---

## Features

- Browse and download files from any device on the same network
- Upload files via drag & drop or file picker
- Browse subdirectories
- Works with any file type — zip, images, videos, documents, etc.
- No dependencies — just Node.js
- Auto-detects your local network IP and prints the share URL on startup

---

## Requirements

- **Node.js v14 or higher** — [Download Node.js](https://nodejs.org)

---

## How to Run

1. Download and extract the zip file.
2. Open a terminal in the extracted folder.
3. Start the server:

```bash
node server.js
```

On startup you will see:

```
  Local File Share
  ────────────────────────────────
  Local:   http://localhost:3000
  Network: http://192.168.1.10:3000  ← share this
```

4. Open the **Network** URL on any device connected to the same Wi-Fi or LAN.

---

## Share a Specific Folder

By default, FileShare serves files from the `uploads/` folder inside the tool directory. To share a different folder, pass it as an argument or environment variable:

If port 3000 is already in use, FileShare will automatically pick a random available port and print the new URL.

**macOS / Linux:**
```bash
# As a CLI argument
node server.js /path/to/your/folder

# As an environment variable
SHARE_DIR=/path/to/your/folder node server.js

# Example
SHARE_DIR=/home/user/Downloads node server.js

# Change the port (default: 3000)
PORT=8080 node server.js
```

**Windows (Command Prompt):**
```cmd
set SHARE_DIR=C:\Users\YourName\Downloads && node server.js

set PORT=8080 && node server.js
```

**Windows (PowerShell):**
```powershell
$env:SHARE_DIR="C:\Users\YourName\Downloads"; node server.js

$env:PORT="8080"; node server.js
```

---

## How to Use

### Downloading Files

1. Open the Network URL shown in the terminal on any device (phone, tablet, laptop) on the same network.
2. Browse folders and click any file to download it.

### Uploading Files

1. On the main page, click the upload area or drag & drop files onto it.
2. Click **Upload to shared folder**.
3. Uploaded files are saved to the `uploads/` folder inside the tool directory.

---

## Route Reference

| Route | Description |
|---|---|
| `/browse` | Browse the shared directory |
| `/browse/subdir` | Navigate into a subfolder |
| `/file/path/to/file` | Download a file |
| `/upload` | Upload files (saved to `uploads/`) |

---

## Security Note

FileShare is designed for **trusted local networks only** — your home or office LAN. Anyone on the same network can access, download, and upload files while the server is running. Do not run it on public or untrusted networks. There is no authentication.

---

## Warranty Disclaimer

This software is provided **"as is"**, without warranty of any kind — express or implied. The authors and Bit&Bytes shall not be held liable for any misuse, unauthorized access, data loss, or any other consequences arising from the use of this software. You are solely responsible for how and where you run it.

---

## License

MIT — see [LICENSE](./LICENSE)

---

## Author

Developed by **Harcharan Singh** / [Bit&Bytes](https://bitnbytes.io)
Email: bitnbytesio@gmail.com
GitHub: https://github.com/bitnbytesio/fileshare
