import { dashboard2027ParaTodos } from "@/lib/dashboard-tp-2027";
import { AcompanhamentoCoreRank } from "../../consultor/nova-area/core-rank-acompanhamento";
import { EquipaCoreAcompanhamento } from "../../consultor/nova-area/equipa-core";
/** A página tem de mudar à hora da abertura, sem nova publicação. */
export const dynamic = "force-dynamic";

export default function PaginaCoreRankAcompanhamento() {
  return <main style={{ padding: "28px", maxWidth: 1100, margin: "0 auto" }}>{dashboard2027ParaTodos() ? <EquipaCoreAcompanhamento admin /> : <AcompanhamentoCoreRank admin />}</main>;
}
