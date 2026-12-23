# PLAYVERSE

직접 만든 게임 모음. 아이콘을 누르면 게임으로 이동합니다.

https://jaycestart.github.io/playverse/

## 통합 계정 (`account.js`)

포털과 모든 게임이 `/playverse/account.js` 하나를 함께 쓴다. 고치면 모든 게임이 함께 바뀐다. 계정은 Firebase 프로젝트 `mirinae-raid` 에 있다. Matevio 는 별도 계정이다.

- `PV.user` 지금 로그인한 사람 `{uid,id}` 또는 `null`, `PV.on((user,이유,전 사람)=>…)` 로그인·로그아웃 알림
- `PV.open()` 로그인 창(로그인했으면 내 계정 창), `PV.pillWhen(()=>메뉴 화면인가)` 구석 로그인 단추
- `const S=PV.sync('게임키',{name,get,set,played,sum,reset})` 기록을 `users/<계정>/<게임키>` 에 맞춘다. 기록이 바뀌면 `S.touch()`. `soft:true` 면 묻지 않고 계정 것을 쓴다
- `PV.beforeLogout(함수)` 로그아웃 전에 저장 올리기

새 게임이 서버에 다른 칸을 만들면 `removeAccount` 에도 그 칸을 더해야 계정을 지울 때 함께 지워진다. `privacy.html` 도 맞춰 고친다.
서버 규칙 원본은 `mirinae2/database.rules.json` 이고, 바꾸면 Firebase 콘솔에 붙여 넣어야 한다.
