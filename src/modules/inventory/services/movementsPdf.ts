import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { COMPANY } from '@/core/data/seed';
import type { Movement, Product } from '@/core/models';
import { formatDateTime, formatNumber } from '@/core/utils/format';

import { MOVEMENT_META } from './inventoryService';

export interface MovementsPdfInput {
  movements: Movement[];
  filterLabel: string;
  query: string;
  products: Map<string, Product>;
  users: Map<string, string>;
  generatedBy: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function signed(n: number): string {
  return n > 0 ? `+${formatNumber(n)}` : formatNumber(n);
}

function buildHtml({ movements, filterLabel, query, products, users, generatedBy }: MovementsPdfInput): string {
  let unitsIn = 0;
  let unitsOut = 0;
  let adjustments = 0;

  const rows = movements
    .map((m) => {
      const p = products.get(m.productId);
      const delta = m.stockAfter - m.stockBefore;
      if (m.type === 'IN') unitsIn += delta;
      else if (m.type === 'OUT') unitsOut += -delta;
      else adjustments += 1;
      const detail = [m.reason, m.reference].filter(Boolean).map(escapeHtml).join(' · ');
      return `<tr>
        <td>${escapeHtml(formatDateTime(m.at))}</td>
        <td class="${m.type}"><b>${MOVEMENT_META[m.type].label}</b></td>
        <td>${escapeHtml(p?.name ?? 'Producto eliminado')}<br><span class="muted">${escapeHtml(p?.sku ?? '')}</span></td>
        <td class="num ${m.type}"><b>${signed(delta)}</b></td>
        <td class="num">${formatNumber(m.stockBefore)} → ${formatNumber(m.stockAfter)}</td>
        <td>${detail}</td>
        <td>${escapeHtml(users.get(m.userId) ?? '—')}</td>
      </tr>`;
    })
    .join('');

  const filters = query.trim() ? `${filterLabel} · búsqueda: "${escapeHtml(query.trim())}"` : filterLabel;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<style>
  @page { margin: 18mm 12mm; }
  body { font-family: Helvetica, Arial, sans-serif; color: #111827; font-size: 10.5px; margin: 0; }
  .head { border-bottom: 3px solid #2F5BEA; padding-bottom: 8px; margin-bottom: 12px; }
  .head h1 { margin: 0; font-size: 18px; color: #2F5BEA; }
  .head p { margin: 2px 0 0; color: #4B5563; }
  .info { margin-bottom: 12px; line-height: 1.6; }
  .cards { display: flex; gap: 8px; margin-bottom: 14px; }
  .card { flex: 1; border: 1px solid #E5E7EB; border-radius: 6px; padding: 8px; }
  .card span { display: block; color: #6B7280; font-size: 9.5px; }
  .card b { font-size: 15px; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  th { background: #2F5BEA; color: #fff; text-align: left; padding: 6px 5px; font-size: 9.5px; }
  td { padding: 6px 5px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
  tr { page-break-inside: avoid; }
  tbody tr:nth-child(even) td { background: #F8FAFC; }
  .num { text-align: right; white-space: nowrap; }
  .muted { color: #6B7280; font-size: 9px; }
  .IN { color: #059669; } .OUT { color: #DC2626; } .ADJUST { color: #2563EB; }
  .empty { text-align: center; color: #6B7280; padding: 24px; }
  .foot { margin-top: 14px; color: #6B7280; font-size: 9px; text-align: center; }
</style></head>
<body>
  <div class="head">
    <h1>Reporte de movimientos de inventario</h1>
    <p>${escapeHtml(COMPANY.name)} · RUC ${COMPANY.ruc}</p>
  </div>
  <div class="info">
    <b>Filtro aplicado:</b> ${filters}<br>
    <b>Generado por:</b> ${escapeHtml(generatedBy)}<br>
    <b>Fecha de emisión:</b> ${escapeHtml(formatDateTime(new Date().toISOString()))}
  </div>
  <div class="cards">
    <div class="card"><span>Movimientos</span><b>${formatNumber(movements.length)}</b></div>
    <div class="card"><span>Unidades ingresadas</span><b class="IN">+${formatNumber(unitsIn)}</b></div>
    <div class="card"><span>Unidades retiradas</span><b class="OUT">-${formatNumber(unitsOut)}</b></div>
    <div class="card"><span>Ajustes</span><b class="ADJUST">${formatNumber(adjustments)}</b></div>
  </div>
  <table>
    <thead><tr>
      <th>Fecha</th><th>Tipo</th><th>Producto</th><th class="num">Cantidad</th>
      <th class="num">Stock</th><th>Motivo / Documento</th><th>Usuario</th>
    </tr></thead>
    <tbody>${rows || '<tr><td colspan="7" class="empty">No hay movimientos para este filtro.</td></tr>'}</tbody>
  </table>
  <div class="foot">${escapeHtml(COMPANY.appName)} · Documento generado desde la aplicación móvil</div>
</body></html>`;
}

/** Genera el PDF con los movimientos recibidos y abre el menú para guardarlo o compartirlo. */
export async function exportMovementsPdf(input: MovementsPdfInput): Promise<void> {
  const html = buildHtml(input);

  if (Platform.OS === 'web') {
    const win = window.open('', '_blank');
    if (!win) throw new Error('El navegador bloqueó la ventana del reporte.');
    win.document.write(html);
    win.document.close();
    win.print();
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });

  // Se renombra el archivo para que tenga un nombre legible al compartirlo.
  const slug = input.filterLabel.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const pdf = new File(Paths.cache, `movimientos-${slug}-${new Date().toISOString().slice(0, 10)}.pdf`);
  if (pdf.exists) pdf.delete();
  new File(uri).moveSync(pdf);

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este dispositivo no permite compartir archivos.');
  }
  await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Exportar movimientos' });
}
