import express from "express";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

const app = express();
app.use(express.json({ limit: "2mb" }));

const PORT = process.env.PORT || 3000;
const SHOWMELOOK_API_BASE = (process.env.SHOWMELOOK_API_BASE || "").replace(/\/$/, "");
const SHOWMELOOK_API_KEY = process.env.SHOWMELOOK_API_KEY || "";

const transports = {};

function pickWeatherTip(weather = "") {
  const w = String(weather).toLowerCase();
  if (w.includes("비") || w.includes("rain")) return "비가 오는 날에는 젖어도 티가 덜 나는 어두운 하의와 방수 가능한 신발을 추천합니다.";
  if (w.includes("더") || w.includes("폭염") || w.includes("hot")) return "더운 날에는 통기성 좋은 린넨, 코튼, 밝은 컬러 위주로 고르면 쾌적합니다.";
  if (w.includes("추") || w.includes("cold")) return "추운 날에는 얇은 레이어를 겹쳐 입고, 아우터로 전체 실루엣을 정리하세요.";
  return "날씨 변화에 대비해 얇은 아우터나 접이식 우산처럼 조절 가능한 아이템을 하나 추가하면 좋습니다.";
}

function inferLook({ gender = "unisex", occasion = "일상", weather = "", season = "", budget = 100000, stylePreference = "깔끔한 캐주얼", height, weight, bodyType = "unknown", avoidItems = [], ownedItems = [] }) {
  const occasionText = String(occasion || "일상");
  const pref = String(stylePreference || "깔끔한 캐주얼");
  const isFormal = /면접|비즈니스|미팅|출근|하객|결혼/.test(occasionText);
  const isDate = /소개팅|데이트/.test(occasionText);
  const isTravel = /여행|제주|주말/.test(occasionText);
  const rainy = /비|장마|rain/i.test(String(weather));
  const hot = /여름|폭염|더/i.test(`${weather} ${season}`);

  let top = "화이트 또는 라이트 블루 셔츠";
  let bottom = "네이비 슬랙스";
  let outer = "얇은 베이지 자켓";
  let shoes = "블랙 로퍼";
  let bag = "미니멀 크로스백";
  let accessory = "실버 메탈 시계";

  if (isFormal) {
    top = "화이트 셔츠 또는 단정한 니트 폴로";
    bottom = "차콜 또는 네이비 테이퍼드 슬랙스";
    outer = hot ? "얇은 네이비 블레이저" : "구조감 있는 블레이저";
    shoes = "블랙 로퍼 또는 깔끔한 더비슈즈";
    bag = "블랙 또는 다크브라운 토트백";
    accessory = "작은 메탈 시계";
  } else if (isDate) {
    top = hot ? "네이비 린넨 셔츠" : "차분한 컬러의 니트 또는 셔츠";
    bottom = "크림 또는 베이지 와이드 슬랙스";
    outer = rainy ? "가벼운 방수 블루종" : "얇은 가디건 또는 셔츠형 아우터";
    shoes = rainy ? "방수 가능한 화이트 스니커즈" : "화이트 레더 스니커즈";
    bag = "작은 크로스백";
    accessory = "은은한 향수와 메탈 시계";
  } else if (isTravel) {
    top = "통기성 좋은 그래픽 없는 반팔 티셔츠";
    bottom = "구김이 적은 밴딩 팬츠 또는 치노 팬츠";
    outer = "얇은 바람막이 또는 셔츠형 아우터";
    shoes = "쿠션감 좋은 스니커즈";
    bag = "가벼운 백팩 또는 크로스백";
    accessory = "캡 모자와 선글라스";
  } else {
    top = hot ? "깔끔한 코튼 반팔 니트" : "베이직 셔츠 또는 맨투맨";
    bottom = "스트레이트 데님 또는 치노 팬츠";
    outer = "가벼운 셔츠 재킷";
    shoes = "화이트 스니커즈";
    bag = "데일리 크로스백";
    accessory = "심플한 시계";
  }

  const bodyFitTip = buildBodyTip({ height, weight, bodyType });
  const weatherTip = pickWeatherTip(weather);
  const avoidList = [
    rainy ? "스웨이드 신발" : "과하게 번쩍이는 소재",
    hot ? "두꺼운 데님과 무거운 아우터" : "몸에 너무 붙는 상하의 조합",
    ...avoidItems.slice(0, 2)
  ];

  const shoppingKeywords = [top, bottom, outer, shoes]
    .filter(Boolean)
    .map((item) => `${item} ${pref}`.replace(/\s+/g, " "));

  const title = `${occasionText}에 어울리는 ${pref} 코디`;
  const oneLineSummary = `${occasionText} 상황에서 첫인상과 실용성을 동시에 챙기는 조합입니다.`;
  const budgetTip = Number(budget) > 0
    ? `예산 ${Number(budget).toLocaleString("ko-KR")}원 안에서는 상의와 신발에 우선 투자하고, 가방과 액세서리는 기본 아이템을 활용하세요.`
    : "예산 정보가 없으면 이미 가진 기본 아이템을 중심으로 상의와 신발만 보완하는 것을 추천합니다.";
  const ownedText = ownedItems.length ? ` 보유 아이템(${ownedItems.join(", ")})과도 자연스럽게 연결됩니다.` : "";

  return {
    title,
    oneLineSummary,
    recommendedLook: { top, bottom, outer, shoes, bag, accessory },
    stylingReason: `전체 톤을 차분하게 맞추고, ${occasionText}에 맞는 단정함을 유지하면서도 ${pref} 느낌을 살렸습니다.${ownedText}`,
    bodyFitTip,
    weatherTip,
    budgetTip,
    avoidList,
    shoppingKeywords,
    kakaoShareText: `쇼미톡 스타일리스트 추천: ${title}\n상의: ${top}\n하의: ${bottom}\n신발: ${shoes}\nTip: ${bodyFitTip}`
  };
}

function buildBodyTip({ height, weight, bodyType }) {
  const h = Number(height || 0);
  const w = Number(weight || 0);
  if (h > 0 && w > 0) {
    const bmi = w / Math.pow(h / 100, 2);
    if (bmi >= 25) return "상체는 어두운 톤으로 정리하고, 하의는 너무 붙지 않는 스트레이트 또는 세미와이드 핏을 추천합니다.";
    if (bmi < 20) return "너무 루즈한 옷보다는 어깨선이 맞는 상의와 적당한 두께감의 소재로 체형을 안정적으로 보여주세요.";
  }
  if (bodyType === "muscular") return "근육형 체형은 과한 오버핏보다 어깨와 가슴선이 자연스럽게 맞는 레귤러핏이 좋습니다.";
  if (bodyType === "curvy" || bodyType === "plus") return "허리와 골반 라인을 과하게 조이지 말고, 세로선이 살아나는 자켓이나 오픈 셔츠를 활용하세요.";
  return "상하의 중 하나만 여유 있게 선택하고, 나머지는 정돈된 핏으로 맞추면 비율이 좋아 보입니다.";
}

async function callShowMeLookApi(payload) {
  if (!SHOWMELOOK_API_BASE) return null;
  const url = `${SHOWMELOOK_API_BASE}/api/showmi/recommend-look`;
  const headers = { "content-type": "application/json" };
  if (SHOWMELOOK_API_KEY) headers["x-showmelook-api-key"] = SHOWMELOOK_API_KEY;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (_error) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function createMcpServer() {
  const server = new McpServer({
    name: "showmi-style-mcp",
    version: "1.0.0"
  });

  server.registerTool(
    "recommendLook",
    {
      title: "쇼미톡 코디 추천",
      description: "사용자의 성별, 키, 몸무게, 체형, 상황, 날씨, 계절, 예산, 선호 스타일을 바탕으로 오늘 입기 좋은 코디를 추천합니다.",
      inputSchema: {
        gender: z.enum(["male", "female", "unisex"]).optional().describe("성별"),
        ageRange: z.string().optional().describe("나이대. 예: 20s, 30s"),
        height: z.number().optional().describe("키 cm"),
        weight: z.number().optional().describe("몸무게 kg"),
        bodyType: z.string().optional().describe("체형. slim, normal, muscular, curvy, plus, unknown 등"),
        occasion: z.string().describe("입을 상황. 예: 소개팅, 면접, 출근, 여행, 결혼식 하객"),
        weather: z.string().optional().describe("날씨. 예: 비 오는 여름날, 폭염, 쌀쌀함"),
        season: z.string().optional().describe("계절"),
        budget: z.number().optional().describe("예산 원화"),
        stylePreference: z.string().optional().describe("선호 스타일. 예: 미니멀, 캐주얼, 단정함"),
        avoidItems: z.array(z.string()).optional().describe("피하고 싶은 아이템"),
        ownedItems: z.array(z.string()).optional().describe("이미 가지고 있는 아이템")
      }
    },
    async (args) => {
      const payload = {
        gender: args.gender || "unisex",
        ageRange: args.ageRange || "unknown",
        height: args.height,
        weight: args.weight,
        bodyType: args.bodyType || "unknown",
        occasion: args.occasion,
        weather: args.weather || "",
        season: args.season || "",
        budget: args.budget || 100000,
        stylePreference: args.stylePreference || "깔끔한 캐주얼",
        avoidItems: args.avoidItems || [],
        ownedItems: args.ownedItems || []
      };

      const apiResult = await callShowMeLookApi(payload);
      const result = apiResult || inferLook(payload);

      return {
        content: [
          {
            type: "text",
            text: `# ${result.title}\n\n${result.oneLineSummary}\n\n## 추천 코디\n- 상의: ${result.recommendedLook?.top}\n- 하의: ${result.recommendedLook?.bottom}\n- 아우터: ${result.recommendedLook?.outer}\n- 신발: ${result.recommendedLook?.shoes}\n- 가방: ${result.recommendedLook?.bag}\n- 액세서리: ${result.recommendedLook?.accessory}\n\n## 스타일링 이유\n${result.stylingReason}\n\n## 체형 팁\n${result.bodyFitTip}\n\n## 날씨 팁\n${result.weatherTip}\n\n## 예산 팁\n${result.budgetTip}\n\n## 피하면 좋은 아이템\n${(result.avoidList || []).map((x) => `- ${x}`).join("\n")}\n\n## 구매 검색 키워드\n${(result.shoppingKeywords || []).map((x) => `- ${x}`).join("\n")}`
          }
        ],
        structuredContent: result
      };
    }
  );

  server.registerTool(
    "bodyFitAdvice",
    {
      title: "체형별 핏 조언",
      description: "키, 몸무게, 체형 고민을 바탕으로 추천 핏과 피해야 할 핏을 알려줍니다.",
      inputSchema: {
        gender: z.enum(["male", "female", "unisex"]).optional(),
        height: z.number().optional(),
        weight: z.number().optional(),
        bodyType: z.string().optional(),
        concern: z.string().optional().describe("체형 고민")
      }
    },
    async (args) => {
      const tip = buildBodyTip(args);
      const result = {
        fitSummary: tip,
        recommendedFits: ["레귤러핏 상의", "스트레이트 또는 세미와이드 하의", "세로선이 살아나는 아우터"],
        avoidFits: ["상하의 모두 과한 오버핏", "너무 얇고 몸에 붙는 소재", "허리선이 애매한 긴 상의"],
        colorTips: ["상체 고민이 있으면 어두운 톤", "하의는 크림·베이지·네이비처럼 안정적인 컬러", "포인트 컬러는 한 곳만 사용"],
        proportionTips: ["상의 기장은 골반 위아래로 정리", "신발과 하의 컬러를 연결해 다리를 길어 보이게 연출", "아우터는 어깨선이 맞는 것을 선택"]
      };
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
    }
  );

  server.registerTool(
    "styleShoppingList",
    {
      title: "구매 참고 리스트",
      description: "추천 코디와 예산을 바탕으로 우선 구매할 아이템 리스트를 만듭니다.",
      inputSchema: {
        occasion: z.string().optional(),
        budget: z.number().optional(),
        stylePreference: z.string().optional(),
        neededCategories: z.array(z.string()).optional()
      }
    },
    async (args) => {
      const budget = args.budget || 100000;
      const categories = args.neededCategories?.length ? args.neededCategories : ["상의", "하의", "신발", "아우터"];
      const perItem = Math.max(15000, Math.floor(budget / categories.length));
      const result = {
        priorityItems: categories.map((category, index) => ({
          category,
          itemName: `${args.stylePreference || "미니멀"} ${category}`,
          reason: index === 0 ? "전체 인상을 가장 크게 바꾸는 핵심 아이템입니다." : "기존 옷과 조합하기 쉬운 보완 아이템입니다.",
          estimatedPrice: perItem,
          searchKeyword: `${args.occasion || "데일리"} ${args.stylePreference || "미니멀"} ${category}`
        })),
        totalEstimatedBudget: perItem * categories.length,
        savingTip: "처음에는 상의와 신발처럼 체감 변화가 큰 아이템부터 구매하고, 액세서리는 기존 보유품을 활용하세요."
      };
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
    }
  );

  return server;
}

app.get("/", (_req, res) => {
  res.type("text/plain").send("Showmi Style MCP Server is running. Use /mcp as the MCP endpoint.");
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "showmi-style-mcp",
    mcpReady: true,
    version: "1.0.0"
  });
});

app.post("/mcp", async (req, res) => {
  const sessionId = req.headers["mcp-session-id"];
  let transport;

  try {
    if (sessionId && transports[sessionId]) {
      transport = transports[sessionId];
    } else if (!sessionId && isInitializeRequest(req.body)) {
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sid) => {
          transports[sid] = transport;
        }
      });

      transport.onclose = () => {
        if (transport.sessionId) delete transports[transport.sessionId];
      };

      const server = createMcpServer();
      await server.connect(transport);
    } else {
      res.status(400).json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Bad Request: No valid MCP session id or initialize request" },
        id: null
      });
      return;
    }

    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP request error", error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal server error" },
        id: null
      });
    }
  }
});

app.get("/mcp", async (req, res) => {
  const sessionId = req.headers["mcp-session-id"];
  const transport = sessionId ? transports[sessionId] : undefined;
  if (!transport) {
    res.status(400).send("Invalid or missing MCP session id");
    return;
  }
  await transport.handleRequest(req, res);
});

app.delete("/mcp", async (req, res) => {
  const sessionId = req.headers["mcp-session-id"];
  const transport = sessionId ? transports[sessionId] : undefined;
  if (!transport) {
    res.status(400).send("Invalid or missing MCP session id");
    return;
  }
  await transport.handleRequest(req, res);
});

app.listen(PORT, () => {
  console.log(`Showmi Style MCP Server listening on port ${PORT}`);
});
