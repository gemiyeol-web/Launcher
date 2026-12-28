# 잘넷데스크 공통 작업 지침

## 수정 위치
- DeskSources에서 `node source-map.cjs all 검색어`로 파일과 줄을 찾는다. 앱별 검색에는 all 대신 저장소 이름을 사용한다.
- 공통 원본은 Launcher/shared에 있다. src/css와 src/js의 {{shared:파일명}} 자리에 빌드 시 각 저장소 src/shared의 고정 사본이 들어간다. lock.json에 SHA-256이 기록된다. 개별 조각은 같은 스코프에서 조립된다.
- 공통 원본을 수정하면 DeskSources에서 `node Launcher/tools/sync.cjs --write`로 일괄 반영한다. 뒤에 저장소 이름을 붙이면 해당 앱만 시범 빌드한다. 전체 배포 전 항상 전체 동기화와 `node Launcher/tools/sync.cjs` 검사를 한다.
- 단독 저장소에서도 Node 22 이상으로 `node build.cjs`와 `node build.cjs --check`를 실행할 수 있다. src/shared 사본의 직접 수정은 검사에서 걸러진다.
- 업무별 계산, 엑셀 열 대응, 데이터 키, 백업 제외 대상, 앱 ID, 연동 메시지, 전역 함수 및 스크립트 순서를 확인한다. 오더데스크 출고 내역의 연도 전체 교체 문구와 재고 양식 구분 등 앱별 처리는 해당 앱에서 관리한다.

## 화면 규격
- BeurerDesk와 SalesDesk를 기준으로 같은 창 너비에서 로고, 펼침 버튼, 워크스페이스와 첫 메뉴의 좌표를 비교한다. 사이드바 전환은 약 300ms이며 메뉴 렌즈는 선택 항목 위치로 이어서 움직인다. 동작 줄이기 설정과 키보드 포커스를 지원한다.
- 라이트·다크와 런처의 화이트 & 블루 배경에서 앱별 강조색과 표의 대비를 확인한다. 표와 카드에는 surfaces.css의 배경·테두리·그림자 변수를 참조한다. 열 제목과 고정열은 스크롤 중 읽을 수 있어야 한다.
- 버튼 그룹은 안쪽 여백과 간격을 확보하고 작은 창에서는 줄을 바꾼다. 선택·호버·비활성 상태, 팝업을 연 직후와 지연 스타일 적용 후를 비교한다. 종료 같은 위험 동작의 색도 확인한다.
- 토스트는 toast.js의 showToast를 사용한다. 하단바 위 20px 여백을 확인한다. 스크롤, 탭 전환, 사이드바 축소에서 이미지 크기와 표 정렬을 확인한다.

## 검증과 배포
- 전체 소스가 있는 환경에서 테스트용 Playwright와 Chrome을 사용한다. 이 PC에서는 DeskSources 기준 ../../.care-ui-test/opt에서 `node ../../Desk27/DeskSources/Launcher/tools/regression.cjs`를 실행한다. 인수로 앱 폴더명 또는 transfer를 지정할 수 있다.
- 다른 환경에서는 Chrome 실행 파일을 DESK_CHROME, 로컬 라이브러리 폴더를 DESK_TEST_ASSETS로 지정한다. 이 폴더에는 ad-tw.js, ad-icons.js, order-xlsx.js, cp21xlsx.js가 필요하다. DESK_BASELINE을 지정하면 해당 폴더의 저장소명.html에서 저장 후 새 버전으로 재시작한다.
- 검사는 임시 브라우저에서 실행한다. Tauri 파일과 원격 업데이트 응답은 모의 처리한다. 실데이터로 초기화·복원 테스트를 수행하지 않는다.
- 각 저장소의 소스 변경을 검토한다. 공통 원본과 해당 앱의 src/shared 및 lock.json을 함께 반영한다. 각 main의 src 변경으로 GitHub Actions가 실행되며 출력이 바뀐 경우 루트 HTML이 자동 커밋된다. 동기화 명령은 로컬 파일을 생성하며 GitHub에 게시하려면 각 변경 저장소를 푸시해야 한다.
- 실패 시 Actions 로그를 확인하고 해당 앱의 직전 정상 커밋과 비교한다. 공통 변경을 되돌릴 때는 Launcher/shared 원본을 복원하고 다시 동기화한 뒤 검사한다. 개별 앱은 해당 변경 커밋을 revert하여 기존 고정 사본과 빌드를 복원할 수 있다.

## 긴 표와 비활성 화면
- 공통 windowed-rows.js의 deskRows.render(tbody, rows, draw, estimate)는 100건 이하는 한 번에 그리고 초과하면 화면 주변만 유지한다. draw는 한 항목을 나타내는 tr 요소나 한 개 이상의 tr 문자열을 반환한다. 목록을 직접 비울 때 deskRows.clear(tbody)로 연결을 해제한다.
- 검색·집계·내보내기·선택과 입력 중인 값은 표 밖 데이터에서 관리한다. 화면 전체 입력칸을 직접 읽어 저장하는 표는 이 방식으로 변경하기 전에 저장 로직을 분리해야 한다. 키보드로 특정 위치를 찾을 때 deskRows.at(tbody,index)를 사용한다.
- 런처의 비활성 프레임은 data-desk-paused로 표시되며 재활성화 시 desk-resume을 받는다. 분할 화면에서는 양쪽을 활성 상태로 유지한다. 저장과 백업은 화면 표시 여부에 의존하지 않는다.
