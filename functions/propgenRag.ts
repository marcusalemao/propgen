/**
 * PropGen — busca na base de conhecimento (RAG), Deno / Base44.
 *
 * É a rota GET /rag do Worker, servida aqui enquanto o Worker não sobe na Cloudflare.
 * O vetor só serve para achar o documento que sustenta a regra; quem decide desconto
 * é a função do Postgres. Documento vencido não entra no resultado (filtro de vigência
 * dentro de buscar_chunks).
 *
 * Uso: ?p=/rag?q=frase  (a função da Base44 não recebe subcaminho)
 */
const SUPABASE_URL = "https://wfgjjankbxynlqbazmvz.supabase.co";
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndmZ2pqYW5rYnh5bmxxYmF6bXZ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMzM4NjEsImV4cCI6MjExMTgwOTg2MX0.jTEmVTEOAABJ4T3cK1BAamIzOPBQDGfWAVjq0yj2GUE";
const TENANT = "11111111-1111-1111-1111-111111111111";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type,authorization",
  "access-control-allow-methods": "GET,POST,OPTIONS",
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...cors },
  });

async function sb(path: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: ANON_KEY, authorization: `Bearer ${ANON_KEY}` },
  });
  if (!res.ok) throw new Error(`banco ${path.split("?")[0]} → ${res.status}`);
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

const rpc = (fn: string, args: Record<string, unknown>) =>
  fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: ANON_KEY,
      authorization: `Bearer ${ANON_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(args),
  }).then(async (r) => {
    if (!r.ok) throw new Error(`rpc ${fn} → ${r.status} ${await r.text()}`);
    return r.json();
  });

async function embed(texto: string): Promise<number[] | null> {
  try {
    const key = Deno.env.get("VC_GEMINI_API_KEY") || Deno.env.get("GEMINI_API_KEY");
    if (!key) return null;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${key}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: "models/gemini-embedding-001",
          content: { parts: [{ text: texto }] },
          outputDimensionality: 1024,
        }),
      },
    );
    const v = (await res.json())?.embedding?.values;
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const url = new URL(req.url);
    const caminho = url.searchParams.get("p") || "/rag";
    const alvo = new URL(caminho, "https://propgen.local");
    const q = (alvo.searchParams.get("q") || "").trim();

    const [ids, docs] = await Promise.all([
      sb(`chunks?tenant_id=eq.${TENANT}&select=id`) as Promise<any[]>,
      sb(
        `docs?tenant_id=eq.${TENANT}&select=titulo,versao,status,vigencia_inicio,vigencia_fim,publicado_em,chunks(count)&order=vigencia_inicio.desc`,
      ) as Promise<any[]>,
    ]);

    let resultados: any[] = [];
    let erro_busca: string | null = null;
    let via: "vetorial+lexico" | "lexico" = "lexico";

    if (q.length >= 3) {
      try {
        const vetor = await embed(q);
        if (!vetor) throw new Error("embedding indisponível no momento");
        const bruto = (await rpc("buscar_chunks", {
          p_tenant: TENANT,
          p_query: q,
          p_embedding: vetor,
          p_limit: 5,
        })) as any[];
        via = "vetorial+lexico";
        resultados = bruto.map((r) => ({
          doc: r.doc_titulo,
          trecho: String(r.texto).slice(0, 260),
          score: Number(Number(r.score).toFixed(3)),
          vigencia_fim: r.vigencia_fim,
        }));
      } catch (e) {
        erro_busca = String(e instanceof Error ? e.message : e);
      }
    }

    const publicados = (docs || []).map((d: any) => d.publicado_em).filter(Boolean).sort();

    return json({
      consulta: q,
      erro_busca,
      stats: {
        trechos: (ids || []).length,
        documentos: (docs || []).length,
        dimensao: 1024,
        indice: "ivfflat, distância de cosseno",
        modelo_embedding: "gemini-embedding-001",
        fallback: "@cf/baai/bge-m3 (Workers AI)",
        ultima_publicacao: publicados.length ? publicados[publicados.length - 1] : null,
        metrica: "0,6 léxico (ts_rank em português) + 0,4 vetorial",
      },
      por_doc: (docs || []).map((d: any) => ({
        titulo: d.titulo,
        versao: d.versao,
        status: d.status,
        vigencia_fim: d.vigencia_fim,
        trechos: d.chunks?.[0]?.count ?? 0,
      })),
      via,
      resultados,
    });
  } catch (e) {
    return json({ erro: String(e instanceof Error ? e.message : e) }, 500);
  }
});
