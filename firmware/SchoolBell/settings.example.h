#pragma once
// 이 파일을 settings.h로 복사해 값을 채웁니다. settings.h는 Git에 올리지 않습니다(.gitignore).
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
// M-Pick 종 화면에서 기기를 추가하면 한 번만 보이는 토큰. 외부에 공개하지 마세요.
const char* DEVICE_TOKEN = "REPLACE_WITH_DEVICE_TOKEN";
// Supabase 프로젝트의 bell-sync 함수 주소
const char* BELL_URL = "https://YOUR_PROJECT.supabase.co/functions/v1/bell-sync";
