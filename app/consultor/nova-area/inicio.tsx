"use client";

import Link from "next/link";
import type { AvisoInicio } from "@/lib/consultor-nova-area";
import { TOTAL_PRIMEIROS_PASSOS } from "@/lib/primeiros-passos";
import estilos from "./inicio.module.css";
import comuns from "./nova-area.module.css";
import { AvisoRelatorioCore } from "./core-rank";
import { FraseDoDia } from "./frase-do-dia";
import { NoticiaTurismo } from "./noticia-turismo";
import { Comunicados } from "./comunicados";
import { ACESSOS_RAPIDOS_2027, temDashboard2027 } from "@/lib/dashboard-tp-2027";
import type { SeccaoNovaArea } from "@/lib/consultor-navegacao";
import { IconeDashboard } from "./menu-2027";
import css2027 from "./dashboard-2027.module.css";

function Icone({ tipo }: { tipo: AvisoInicio["icone"] }) {
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {tipo === "trofeu" ? <><path d="M8 3h8v5a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 12v5m-4 4h8m-7-4h6v4H9Z" /></>
      : tipo === "hotel" ? <><path d="M4 21V4h11v17M15 10h5v11M2 21h20M7 7h1m3 0h1M7 11h1m3 0h1M7 15h1m3 0h1m-3 6v-3h3v3" /></>
      : <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 2h6v4H9V2ZM9 11h6m-6 4h6m-6 3h3" /></>}
  </svg>;
}

function CartaoQuestionario({ aviso, aoAbrirEventos }: { aviso: AvisoInicio; aoAbrirEventos?: () => void }) {
  return <article className={estilos.cartao} data-aviso={aviso.id}>
    <Link className={estilos.cartaoLink} href={`${aviso.href}${aviso.href.includes("?") ? "&" : "?"}origem=nova-area`} onClick={evento => {
      if (aviso.categoria === "sondagem" && aoAbrirEventos && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey) {
        evento.preventDefault(); aoAbrirEventos();
      }
    }}>
      <div className={estilos.cartaoTopo}>
        <span className={estilos.icone}><Icone tipo={aviso.icone} /></span>
        <span className={estilos.etiqueta}>{aviso.anonimo ? "Anónimo" : "Por responder"}</span>
      </div>
      <div className={estilos.cartaoTexto}><h3>{aviso.titulo}</h3><p>{aviso.texto}</p></div>
      <span className={estilos.responder}>
        <span className={estilos.responderTexto}>{aviso.categoria === "sondagem" ? "Responder à sondagem" : "Responder ao questionário"}</span> <span aria-hidden="true">→</span>
      </span>
    </Link>
  </article>;
}

interface PropsInicio {
  avisos: AvisoInicio[];
  erroAvisos: boolean;
  feitos: number;
  aoComecar?: () => void;
  acabadoAgora: boolean;
  email: string;
  aoAbrirCore: () => void;
  aoAbrirEventos: () => void;
  aoAbrirSeccao?: (seccao: SeccaoNovaArea) => void;
}

function PendenciasInicio({ avisos, erroAvisos, aoAbrirEventos }: Pick<PropsInicio, "avisos" | "erroAvisos" | "aoAbrirEventos">) {
  const evento = avisos.filter(a => a.categoria === "evento");
  const equipa = avisos.filter(a => a.categoria === "equipa");
  const sondagens = avisos.filter(a => a.categoria === "sondagem");
  return <section id="questionarios-inicio" className={estilos.seccao} tabIndex={-1} aria-labelledby="titulo-questionarios-inicio">
      <div className={estilos.cabecalho}>
        <div><span className={comuns.etiqueta}>AVISOS PARA TI</span><h2 id="titulo-questionarios-inicio">Questionários e sondagens por responder</h2></div>
        {!erroAvisos && avisos.length > 0 && <span className={estilos.contador}>{avisos.length} {avisos.length === 1 ? "pendente" : "pendentes"}</span>}
      </div>
      {erroAvisos && <p role="alert" className={comuns.erroOrganizacao}>Não foi possível carregar todos os avisos. Atualiza a página para tentar novamente.</p>}
      {evento.length > 0 && <div className={`${estilos.grupo} ${estilos.importantes}`}>
        <div className={estilos.importantesCabecalho}>
          <span className={estilos.importantesIcone} aria-hidden="true">!</span>
          <div><span className={estilos.importantesEtiqueta}>Avisos importantes</span>
            <h3>{evento.length === 1 ? "Tens 1 questionário do evento por responder" : `Tens ${evento.length} questionários do evento por responder`}</h3>
          </div>
        </div>
        <div className={estilos.evento}><span aria-hidden="true">●</span><strong>Teambuilding Tropa de Elite</strong><span>14 de novembro de 2026</span></div>
        <div className={estilos.grelha}>{evento.map(aviso => <CartaoQuestionario key={aviso.id} aviso={aviso} />)}</div>
      </div>}
      {equipa.length > 0 && <div className={estilos.grupo}>
        <h3 className={estilos.tituloGrupo}>A nossa equipa</h3>
        <div className={estilos.grelha}>{equipa.map(aviso => <CartaoQuestionario key={aviso.id} aviso={aviso} />)}</div>
      </div>}
      {sondagens.length > 0 && <div className={estilos.grupo}>
        <h3 className={estilos.tituloGrupo}>Sondagens dos eventos presenciais</h3>
        <div className={estilos.grelha}>{sondagens.map(aviso => <CartaoQuestionario key={aviso.id} aviso={aviso} aoAbrirEventos={aoAbrirEventos} />)}</div>
      </div>}
      {!erroAvisos && avisos.length === 0 && <div className={estilos.vazio}>
        <span className={estilos.icone} aria-hidden="true">✓</span><div><strong>Está tudo em dia.</strong><p>Não tens questionários nem sondagens por responder neste momento.</p></div>
      </div>}
  </section>;
}

export function InicioNovaArea(props: PropsInicio) {
  const { email, feitos, aoComecar, acabadoAgora, aoAbrirCore, aoAbrirSeccao } = props;
  const piloto = temDashboard2027(email);
  const comunicados = <section className={estilos.seccao} aria-labelledby="titulo-comunicados-inicio">
    <div className={estilos.cabecalho}><div><span className={comuns.etiqueta}>NOVIDADES DA EQUIPA</span><h2 id="titulo-comunicados-inicio">{piloto ? "Comunicados recentes" : "Comunicados"}</h2></div>
      {piloto && aoAbrirSeccao && <button type="button" className={css2027.verTodos} onClick={() => aoAbrirSeccao("comunicados")}>Ver todos <span aria-hidden="true">→</span></button>}
    </div>
    <Comunicados email={email} limite={piloto ? 3 : undefined} emSlidesNoTelemovel={piloto} />
  </section>;
  const diarios = <div className={estilos.destaquesDiarios}><FraseDoDia /><NoticiaTurismo email={email} /></div>;
  const arranque = <>
    {!piloto && <AvisoRelatorioCore email={email} aoAbrir={aoAbrirCore} />}
    {acabadoAgora && <div role="status" className={estilos.concluido}>
      <span aria-hidden="true">✓</span><div><strong>Primeiros passos concluídos!</strong><p>O teu arranque está feito. A partir de agora, encontras aqui as novidades e os avisos da equipa.</p></div>
    </div>}
    {!piloto && aoComecar && feitos < TOTAL_PRIMEIROS_PASSOS && <div className={estilos.arranque}>
      <div><span className={comuns.etiqueta}>ESTÁS A COMEÇAR?</span><h2>Vamos dar os primeiros passos.</h2>
        <p>Segue as tarefas do “{piloto ? "Onboarding" : "Começa aqui"}” e marca cada uma quando a concluíres.</p>
        <span className={estilos.progresso}>{feitos} de {TOTAL_PRIMEIROS_PASSOS} tarefas concluídas</span>
      </div>
      <button type="button" className={comuns.botao} onClick={aoComecar}>{feitos ? "Continuar os primeiros passos" : "Começar agora"} <span aria-hidden="true">→</span></button>
    </div>}
  </>;
  return <section id="inicio-nova-area" aria-labelledby="titulo-inicio" className={piloto ? `${css2027.inicio} ${estilos.inicio2027}` : undefined}>
    <div className={comuns.intro}>
      <span className={comuns.etiqueta}>A TUA EQUIPA, NUM SÓ LUGAR</span>
      <h1 id="titulo-inicio">Início<span>.</span></h1>
      <p>{piloto ? "O que precisas de saber. As ferramentas para avançar." : "Os teus avisos, questionários, sondagens e novidades da equipa."}</p>
    </div>
    {piloto ? <>
      <PendenciasInicio {...props} />
      {arranque}
      {aoAbrirSeccao && <section className={css2027.acessos} aria-labelledby="titulo-acessos-rapidos">
        <div className={estilos.cabecalho}><div><span className={comuns.etiqueta}>À DISTÂNCIA DE UM CLIQUE</span><h2 id="titulo-acessos-rapidos">As tuas ferramentas</h2></div></div>
        <div className={css2027.acessosGrelha}>{ACESSOS_RAPIDOS_2027.map(acesso => <button key={acesso.destino} type="button" className={css2027.acesso} aria-controls="conteudo-nova-area" onClick={() => aoAbrirSeccao(acesso.destino)}>
          <span className={css2027.acessoIcone}><IconeDashboard tipo={acesso.icone} /></span>
          <strong>{acesso.titulo}</strong><span>{acesso.texto}</span><span className={css2027.acessoSeta} aria-hidden="true">↗</span>
        </button>)}</div>
      </section>}
      {comunicados}
      <section className={css2027.inspiracao} aria-label="Inspiração e turismo">{diarios}</section>
    </> : <>{comunicados}{diarios}{arranque}<PendenciasInicio {...props} /></>}
  </section>;
}
