#!/bin/bash
# Double-click on the machine to be controlled (macOS). First run installs the two libraries.
cd "$(dirname "$0")" || exit 1
V="$HOME/.local/share/remote-helper-venv"
if ! "$V/bin/python" -c "import websockets, pyautogui" 2>/dev/null; then
  echo "ติดตั้งครั้งแรก รอสักครู่…"
  python3 -m venv "$V" && "$V/bin/python" -m pip -q install --upgrade pip && "$V/bin/pip" -q install websockets pyautogui || { echo "ติดตั้งไม่สำเร็จ"; read -r; exit 1; }
fi
echo "เปิดหน้าต่างนี้ค้างไว้ตลอดเวลาที่ให้คุมเครื่อง (ปิดหน้าต่าง = เลิกให้คุม)"
(sleep 2; open "http://127.0.0.1:47821/") &
exec "$V/bin/python" remote-helper.py
