# 쑥쑥찰칵 출시 준비

## 데이터와 비용

[SQLite 라이선스](https://sqlite.org/copyright.html)는 별도 사용료가 없습니다. [SQLite 사용 사례](https://www.sqlite.org/mostdeployed.html)와 [적용 범위](https://sqlite.org/whentouse.html)를 검토해 API 한 대로 시작하는 구조를 선택했습니다. 호스팅과 영구 디스크, 백업, 네트워크 비용은 별도입니다.

API는 DB를 독점 사용합니다. 같은 DB를 여러 프로세스나 서버가 공유하지 않도록 하세요. 원본 사진은 별도 테이블에서 읽고 프로필 이미지와 나머지 메타데이터는 프로세스가 보관합니다. 저장 시 각 레코드를 비교해 변경된 행을 트랜잭션으로 반영합니다. 앨범 조회는 아직 사진 전체를 반환합니다. 공개 출시 전 예상 최대 사진 수와 동시 접속 수로 메모리와 응답 크기를 점검하고 필요하면 썸네일과 페이지 조회를 도입하세요.

1. API를 중지하고 기존 JSON과 동영상 디렉터리를 함께 백업합니다. 원본은 웹에서 접근할 수 없는 곳에 보관합니다.
2. API 환경에 `NODE_ENV=production`, HTTPS 웹 주소 목록 `CORS_ORIGINS`, 영구 로컬 디스크의 절대 경로 `DATA_FILE`과 `SQLITE_FILE`을 지정합니다. 예를 들어 `/srv/family/app.json`과 `/srv/family/app.json.sqlite`입니다. 영상은 `/srv/family/app.json.videos/`에 저장됩니다. 로컬의 임시 컨테이너 디스크는 피하세요.
3. `npm run start:api`로 시작하면 신규 DB에만 JSON을 이관합니다. 계정, 가족 권한과 사진·영상 재생을 점검합니다. 이전 JSON은 이관 후 변경이나 삭제가 반영되지 않으므로 복구용으로 격리하고 보존 기간에 맞춰 폐기하세요. 빈 DB가 이전 JSON을 다시 가져오지 않도록 주의하세요.
4. HTTPS 프록시에서 API만 노출하고 내부 포트와 데이터 디렉터리는 차단합니다. 업로드 크기와 변환 요청 시간, 가입·로그인·초대 요청 빈도 제한을 설정합니다. 로그에 인증 헤더, 초대 코드, 글이나 미디어 본문을 남기지 않습니다.

## 백업과 복원

- API를 정상 종료하고 `BACKUP_DIR`에 외부 비공개 백업 경로를 설정합니다. 저장소 루트에서 `npm run backup:api`를 실행합니다. SQLite 무결성을 검사하고 DB와 등록된 영상을 복사합니다. `complete.json`이 있는 백업만 사용합니다.
- 별도 복구 디렉터리에서 `app.json.sqlite`와 `app.json.videos/`를 함께 복원합니다. `DATA_FILE`은 복구 디렉터리의 `app.json`으로 지정합니다. 복원본에서 푸시를 끈 채 접근 권한과 자료를 검사한 뒤 전환합니다.
- 백업은 암호화하고 접근자, 자동 실행 주기와 보존 기간을 정합니다. 복원 시 삭제 요청을 다시 반영할 절차도 마련합니다.

## 푸시와 빌드

1. 모바일 환경에 `EXPO_PUBLIC_API_URL`의 HTTPS 주소, 실제 등록한 `IOS_BUNDLE_ID`, `ANDROID_PACKAGE`, `EAS_PROJECT_ID`를 지정합니다. Android의 `GOOGLE_SERVICES_JSON`은 EAS 파일 환경 변수로 전달합니다. [Expo 푸시 설정](https://docs.expo.dev/push-notifications/push-notifications-setup/)에 따라 Apple APNs와 Android FCM v1 발송 자격 증명을 등록합니다.
2. API에서 `PUSH_ENABLED=true`를 설정합니다. Expo 토큰 인증을 사용하면 API에만 `EXPO_ACCESS_TOKEN`을 설정합니다. 앱이나 저장소에 비밀키를 넣지 않습니다.
3. `apps/mobile`에서 EAS CLI로 `eas build --profile preview --platform all`을 실행해 테스트 기기에 설치합니다. **설정 → 이 기기 푸시 켜기**에서 권한을 허용합니다. 기기 등록은 로그인 세션에 연결되어 재로그인 후 다시 켜야 합니다.
4. 두 기기에서 가족 참여, 게시글·댓글, 공지, 공감, 수신 거절, 로그아웃과 계정 전환을 검증합니다. 알림 본문에는 일반 안내가 담기며 알림 ID로 접근 권한을 다시 확인합니다. [Expo 수신 결과](https://docs.expo.dev/push-notifications/sending-notifications/)를 15분 후 확인합니다. API 재시작 시 대기 중인 확인 작업이 사라지며 실패한 발송은 자동 재시도하지 않습니다.
5. 실제 서명과 설정을 검증한 뒤 `eas build --profile production --platform all`로 배포용 빌드를 만듭니다. 번들 내보내기와 서명된 스토어 패키지 생성은 별도 단계입니다.

## 출시 전 점검

- [ ] 운영자 연락처, 약관, 개인정보 처리방침과 보관·삭제 기간을 확정하고 앱과 스토어에 연결합니다. 가족 초대 코드 전달 범위와 보호자 권한, 가족 탈퇴·차단·신고 및 게시물 관리 정책을 검토합니다.
- [ ] **설정 → 계정 삭제**에서 비밀번호를 확인하고 삭제를 검증합니다. 현재 소유자 탈퇴 시 해당 아이 앨범 전체와 가족이 작성한 자료도 삭제됩니다. 일반 참여자는 본인이 작성한 자료가 삭제됩니다. 출시 전 소유권 이전 필요 여부를 결정합니다.
- [ ] 웹 빌드를 HTTPS로 제공하고 `/delete-account.html`에서 로그인 후 설정으로 이동하는지 확인합니다. [Apple 계정 삭제 안내](https://developer.apple.com/support/offering-account-deletion-in-your-app/)와 [Google Play 삭제 안내](https://support.google.com/googleplay/android-developer/answer/13327111)에 맞춰 공개 삭제 URL과 보존 예외를 검토합니다.
- [ ] 실기기에서 한영 화면, OS 권한 문구, 카메라, 동영상, 파일 저장, 알림, 가족 외 접근 차단을 점검합니다. 아이콘, 스크린샷, 지원 URL, 스토어 개인정보 및 데이터 보안 응답, 연령 등급과 심사용 계정을 준비합니다.
- [ ] 운영 디스크 용량 경보, 오류 모니터링, 백업 자동화와 복구 훈련을 완료합니다. 테스트 자료와 운영 자료를 분리합니다.
