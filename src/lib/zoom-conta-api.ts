import { ErroContaZoom, type CredenciaisContaZoom } from "./zoom-conta";

type Objeto = Record<string, unknown>;
export class ApiContaZoom {
  private token = "";
  constructor(private credenciais: CredenciaisContaZoom, private sinal: AbortSignal, private transporte: typeof fetch = fetch) {}
  private async json(url: string, opcoes: RequestInit = {}): Promise<Objeto> {
    let r: Response;
    try { r = await this.transporte(url, { ...opcoes, cache: "no-store", redirect: "error", signal: AbortSignal.any([this.sinal, AbortSignal.timeout(12000)]) }); }
    catch { throw new ErroContaZoom("A consulta ao Zoom demorou ou falhou. Os últimos dados mantêm-se."); }
    const dados = await r.json().catch(() => null);
    if (!r.ok) {
      if (r.status === 429) throw new ErroContaZoom("O Zoom atingiu o limite de pedidos. A atualização será repetida.");
      if (r.status >= 500) throw new ErroContaZoom("O Zoom está temporariamente indisponível. Os últimos dados mantêm-se.");
      if (r.status === 404 && dados?.code === 3001) throw new ErroContaZoom("Reunião Zoom retirada.", 404);
      if (r.status === 401 || url.startsWith("https://zoom.us/oauth/")) throw new ErroContaZoom("Confere as credenciais e ativa a aplicação em Activation no Zoom Marketplace.", 401);
      if (r.status === 400 || r.status === 403) throw new ErroContaZoom("Confere as permissões Zoom: listar utilizadores, listar reuniões e consultar uma reunião.", 403);
      throw new ErroContaZoom("O Zoom não conseguiu devolver os dados. Os últimos dados mantêm-se.");
    }
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) throw new ErroContaZoom("O Zoom devolveu uma resposta incompleta.");
    return dados;
  }
  async autenticar() {
    const c = this.credenciais;
    const dados = await this.json("https://zoom.us/oauth/token", { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "account_credentials", account_id: c.accountId }).toString() });
    if (typeof dados.access_token !== "string" || !dados.access_token) throw new ErroContaZoom("O Zoom não devolveu um token de acesso.");
    this.token = dados.access_token;
  }
  private async obter(caminho: string) {
    if (!this.token) await this.autenticar();
    return this.json("https://api.zoom.us/v2" + caminho, { headers: { Authorization: `Bearer ${this.token}` } });
  }
  private async paginas(caminho: string, campo: string): Promise<Objeto[]> {
    const itens: Objeto[] = [], tokens = new Set<string>(); let token = "";
    for (let pagina = 0; pagina < 100; pagina++) {
      const d = await this.obter(caminho + `${caminho.includes("?") ? "&" : "?"}page_size=300${token ? `&next_page_token=${encodeURIComponent(token)}` : ""}`);
      if (!Array.isArray(d[campo]) || d[campo].some((a: unknown) => !a || typeof a !== "object" || Array.isArray(a))) throw new ErroContaZoom("O Zoom devolveu uma lista incompleta.");
      itens.push(...d[campo]);
      if (!d.next_page_token) {
        if (typeof d.total_records === "number" && itens.length < d.total_records) throw new ErroContaZoom("A lista do Zoom ficou incompleta. Os últimos dados mantêm-se.");
        return itens;
      }
      if (typeof d.next_page_token !== "string" || tokens.has(d.next_page_token)) throw new ErroContaZoom("O Zoom repetiu uma página de resultados.");
      token = d.next_page_token; tokens.add(token);
    }
    throw new ErroContaZoom("A consulta do Zoom excedeu o limite de páginas. Os últimos dados mantêm-se.");
  }
  async reunioesAgendadas() {
    const utilizadores = [...await this.paginas("/users?status=active", "users"), ...await this.paginas("/users?status=inactive", "users")];
    const hosts = new Set<string>(), reunioes = new Set<string>();
    for (const u of utilizadores) {
      if (typeof u.id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(u.id)) throw new ErroContaZoom("O Zoom devolveu um anfitrião inválido.");
      hosts.add(u.id);
    }
    if (!hosts.size) throw new ErroContaZoom("O Zoom não devolveu os anfitriões da conta. Os últimos dados mantêm-se.");
    for (const host of hosts) for (const m of await this.paginas(`/users/${encodeURIComponent(host)}/meetings?type=scheduled`, "meetings")) {
      const id = String(m.id ?? "");
      if (!/^\d{5,20}$/.test(id)) throw new ErroContaZoom("O Zoom devolveu uma reunião inválida.");
      reunioes.add(id);
    }
    return [...reunioes];
  }
  async reuniao(id: string) {
    if (!/^\d{5,20}$/.test(id)) throw new ErroContaZoom("Identificador Zoom inválido.", 400);
    return this.obter(`/meetings/${id}?show_previous_occurrences=true`);
  }
}
