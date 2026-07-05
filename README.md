# Showmi Style MCP Server

카카오 Agentic Player 10 / PlayMCP in KC 제출용 쇼미톡 스타일리스트 MCP 서버입니다.

## 기능

- `recommendLook`: 상황, 체형, 날씨, 예산 기반 코디 추천
- `bodyFitAdvice`: 체형별 핏 조언
- `styleShoppingList`: 구매 참고용 아이템 리스트 생성

## 환경 변수

- `PORT`: 서버 포트. 기본값 3000
- `SHOWMELOOK_API_BASE`: 선택. 쇼미룩 API 주소. 예: https://www.showmelook.com
- `SHOWMELOOK_API_KEY`: 선택. 쇼미룩 API 호출용 키

## 로컬 실행

```bash
npm install
npm start
```

Health check:

```bash
curl http://localhost:3000/health
```

MCP endpoint:

```text
http://localhost:3000/mcp
```
