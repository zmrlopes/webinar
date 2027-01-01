"use client";

import { menuDashboard2027, type ItemMenu2027 } from "@/lib/dashboard-tp-2027";
import type { SeccaoNovaArea } from "@/lib/consultor-navegacao";
import css from "./dashboard-2027.module.css";

const DESENHOS = {
  inicio: "m3 10 9-7 9 7v10H3V10 M9 20v-7h6v7",
  pessoa: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2",
  negocio: "M4 21V11h4v10 M10 21V7h4v14 M16 21V3h4v18",
  alvo: "M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l9-9 M16 3h5v5",
  mala: "M8 6V3h8v3 M3 6h18v15H3V6 M8 6v15 M16 6v15",
  marketing: "m4 10 14-6v16L4 14v-4 M4 10H2v4h2 M7 15l1 6h3l-1-5 M21 7l2-1 M21 17l2 1",
  academia: "m2 8 10-5 10 5-10 5L2 8 M6 10v7l6 4 6-4v-7 M22 8v8",
  calendario: "M3 5h18v16H3V5 M7 3v4 M17 3v4 M3 11h18 M7 15h2 M13 15h2",
  comunicado: "M4 4h16v13H9l-5 4V4 M8 8h8 M8 12h6",
  trofeu: "M7 4h10v6a5 5 0 0 1-10 0V4 M7 6H4a3 3 0 0 0 3 4 M17 6h3a3 3 0 0 1-3 4 M12 15v4 M8 21h8 M9 19h6",
  assistente: "M5 8h14v12H5V8 M12 8V4 M10 3h4 M9 12v2 M15 12v2 M9 17h6 M2 12v4 M22 12v4",
};

export function IconeDashboard({ tipo }: { tipo: NonNullable<ItemMenu2027["icone"]> }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={DESENHOS[tipo]} /></svg>;
}

type Navegar = (destino: SeccaoNovaArea, vista?: "mapas" | "patamar") => void;

export function MenuDashboard2027({ seccao, vista, aoAbrir, souLider, onboardingConcluido = false, comIncentivos = false }: {
  seccao: SeccaoNovaArea; vista: "mapas" | "patamar"; aoAbrir: Navegar; souLider: boolean; onboardingConcluido?: boolean; comIncentivos?: boolean;
}) {
  function ativo(item: ItemMenu2027): boolean {
    return item.itens ? item.itens.some(ativo) : item.destino === seccao && (!item.vista || item.vista === vista);
  }
  function itemMenu(item: ItemMenu2027) {
    const identidade = <>{item.icone && <IconeDashboard tipo={item.icone} />}<span>{item.titulo}{item.destino === "comeca-aqui" && onboardingConcluido && <small> · Concluído</small>}</span></>;
    if (item.itens) return <details key={item.titulo} className={css.grupoMenu}>
      <summary className={css.menuTitulo} data-ativo={ativo(item)}>{identidade}<svg className={css.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></summary>
      <div className={css.submenu}>{item.itens.map(itemMenu)}</div>
    </details>;
    return <button key={item.titulo} type="button" className={css.menuItem} aria-current={ativo(item) ? "page" : undefined} aria-controls="conteudo-nova-area" onClick={() => item.destino && aoAbrir(item.destino, item.vista)}>{identidade}</button>;
  }
  return <div className={css.menuLista}>
    <span className={css.menuLegenda}>A TUA ÁREA DE TRABALHO</span>
    {menuDashboard2027(comIncentivos).map(itemMenu)}
    {souLider && itemMenu({ titulo: "Admin", destino: "admin", icone: "pessoa" })}
  </div>;
}
