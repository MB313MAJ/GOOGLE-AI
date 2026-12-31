export interface SvgLayerInfo {
  index: number;
  id: string;
  label: string;
  visible: boolean;
  primaryColor: string;
  textItems: Array<{
    textIndex: number;
    content: string;
  }>;
  elementCount: number;
}

export interface StarterSvgTemplate {
  id: string;
  title: string;
  subtitle: string;
  svg: string;
}

export const STARTER_SVG_TEMPLATES: StarterSvgTemplate[] = [
  {
    id: 'product-card',
    title: 'بطاقة إطلاق منتج',
    subtitle: '4 طبقات منظمة: خلفية، أشكال هندسية، نصوص، وزر إجراء',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500" direction="ltr">
  <g id="layer-background" data-name="الخلفية">
    <rect x="0" y="0" width="800" height="500" rx="24" fill="#F8FAFC"/>
    <rect x="24" y="24" width="752" height="452" rx="18" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  </g>
  <g id="layer-geometry" data-name="الأشكال الهندسية">
    <rect x="64" y="64" width="240" height="372" rx="16" fill="#1A73E8" opacity="0.12"/>
    <circle cx="184" cy="210" r="82" fill="#1A73E8"/>
    <rect x="130" y="268" width="108" height="108" rx="18" fill="#F59E0B" opacity="0.9"/>
    <polygon points="184,154 226,228 142,228" fill="#FFFFFF" opacity="0.92"/>
  </g>
  <g id="layer-typography" data-name="العنوان والوصف">
    <text x="720" y="160" text-anchor="end" unicode-bidi="plaintext" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="38" font-weight="700" fill="#0F172A">نظام العمل الذكي</text>
    <text x="720" y="212" text-anchor="end" unicode-bidi="plaintext" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="21" font-weight="400" fill="#475569">إصدار سطح المكتب لإدارة المشاريع والملفات</text>
    <text x="720" y="252" text-anchor="end" unicode-bidi="plaintext" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="17" font-weight="400" fill="#64748B">طبقات متجهية قابلة للتعديل والتخصيص المباشر</text>
  </g>
  <g id="layer-cta" data-name="زر الإجراء">
    <rect x="520" y="318" width="200" height="58" rx="12" fill="#1A73E8"/>
    <text x="620" y="355" text-anchor="middle" unicode-bidi="plaintext" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="20" font-weight="600" fill="#FFFFFF">ابدأ الآن</text>
  </g>
</svg>`,
  },
  {
    id: 'analytics-poster',
    title: 'رسم بياني لمؤشرات النمو',
    subtitle: '4 طبقات: إطار، شبكة، أعمدة بيانات، وعنوان',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500" direction="ltr">
  <g id="layer-bg" data-name="الإطار والخلفية">
    <rect x="0" y="0" width="800" height="500" rx="20" fill="#0F172A"/>
    <rect x="28" y="28" width="744" height="444" rx="14" fill="#1E293B"/>
  </g>
  <g id="layer-grid" data-name="خطوط الشبكة">
    <line x1="80" y1="160" x2="720" y2="160" stroke="#334155" stroke-width="1.5"/>
    <line x1="80" y1="240" x2="720" y2="240" stroke="#334155" stroke-width="1.5"/>
    <line x1="80" y1="320" x2="720" y2="320" stroke="#334155" stroke-width="1.5"/>
    <line x1="80" y1="400" x2="720" y2="400" stroke="#64748B" stroke-width="2"/>
  </g>
  <g id="layer-bars" data-name="أعمدة البيانات">
    <rect x="130" y="300" width="80" height="100" rx="8" fill="#3B82F6"/>
    <rect x="260" y="245" width="80" height="155" rx="8" fill="#60A5FA"/>
    <rect x="390" y="195" width="80" height="205" rx="8" fill="#10B981"/>
    <rect x="520" y="145" width="80" height="255" rx="8" fill="#F59E0B"/>
  </g>
  <g id="layer-labels" data-name="العناوين والأرقام">
    <text x="720" y="96" text-anchor="end" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="30" font-weight="700" fill="#F8FAFC">تقرير الأداء الربع سنوي</text>
    <text x="170" y="432" text-anchor="middle" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="16" fill="#CBD5E1">الربع 1</text>
    <text x="300" y="432" text-anchor="middle" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="16" fill="#CBD5E1">الربع 2</text>
    <text x="430" y="432" text-anchor="middle" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="16" fill="#CBD5E1">الربع 3</text>
    <text x="560" y="432" text-anchor="middle" font-family="IBM Plex Sans Arabic, Arial, sans-serif" font-size="16" fill="#CBD5E1">الربع 4</text>
  </g>
</svg>`,
  },
];

function findFirstFillColor(groupEl: Element): string {
  const direct = groupEl.getAttribute('fill');
  if (direct && direct !== 'none' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(direct)) {
    return direct;
  }
  const shapes = groupEl.querySelectorAll('rect, circle, ellipse, polygon, path, line, polyline, text');
  for (const shape of Array.from(shapes)) {
    const fill = shape.getAttribute('fill');
    if (fill && fill !== 'none' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fill)) {
      return fill;
    }
    const stroke = shape.getAttribute('stroke');
    if (stroke && stroke !== 'none' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(stroke)) {
      return stroke;
    }
  }
  return '#1A73E8';
}

function getDirectGroups(svgEl: Element): Element[] {
  const groups = Array.from(svgEl.children).filter((child) => child.tagName.toLowerCase() === 'g');
  if (groups.length > 0) return groups;
  return Array.from(svgEl.querySelectorAll('g')).slice(0, 20);
}

function parseSvgDoc(svgString: string): { doc: Document; svg: Element } | null {
  if (typeof DOMParser === 'undefined') return null;
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg || doc.querySelector('parsererror')) return null;
  return { doc, svg };
}

function serializeSvgDoc(svg: Element): string {
  const serializer = new XMLSerializer();
  return serializer.serializeToString(svg);
}

export function extractSvgLayers(svgString: string): SvgLayerInfo[] {
  const parsed = parseSvgDoc(svgString);
  if (!parsed) return [];
  const groups = getDirectGroups(parsed.svg);

  return groups.map((g, index) => {
    const id = g.getAttribute('id') || `layer-${index + 1}`;
    const label = g.getAttribute('data-name') || g.getAttribute('aria-label') || id;
    const style = g.getAttribute('style') || '';
    const isHidden = g.getAttribute('display') === 'none' || /display\s*:\s*none/i.test(style) || g.getAttribute('visibility') === 'hidden';
    const textEls = Array.from(g.querySelectorAll('text'));
    const textItems = textEls.map((el, textIndex) => ({
      textIndex,
      content: (el.textContent || '').trim(),
    }));
    const elementCount = g.querySelectorAll('rect, circle, ellipse, polygon, path, line, polyline, text').length;

    return {
      index,
      id,
      label,
      visible: !isHidden,
      primaryColor: findFirstFillColor(g),
      textItems,
      elementCount,
    };
  });
}

export function toggleSvgLayerVisibility(svgString: string, layerIndex: number): string {
  const parsed = parseSvgDoc(svgString);
  if (!parsed) return svgString;
  const groups = getDirectGroups(parsed.svg);
  const target = groups[layerIndex];
  if (!target) return svgString;

  const isHidden = target.getAttribute('display') === 'none' || target.getAttribute('visibility') === 'hidden';
  if (isHidden) {
    target.removeAttribute('display');
    target.removeAttribute('visibility');
  } else {
    target.setAttribute('display', 'none');
  }
  return serializeSvgDoc(parsed.svg);
}

export function reorderSvgLayers(svgString: string, fromIndex: number, toIndex: number): string {
  if (fromIndex === toIndex) return svgString;
  const parsed = parseSvgDoc(svgString);
  if (!parsed) return svgString;
  const groups = getDirectGroups(parsed.svg);
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= groups.length || toIndex >= groups.length) {
    return svgString;
  }

  const moving = groups[fromIndex];
  const anchor = groups[toIndex];
  const parent = moving.parentNode;
  if (!parent || parent !== anchor.parentNode) return svgString;

  if (fromIndex < toIndex) {
    parent.insertBefore(moving, anchor.nextSibling);
  } else {
    parent.insertBefore(moving, anchor);
  }
  return serializeSvgDoc(parsed.svg);
}

export function updateSvgLayerText(
  svgString: string,
  layerIndex: number,
  textIndex: number,
  newValue: string
): string {
  const parsed = parseSvgDoc(svgString);
  if (!parsed) return svgString;
  const groups = getDirectGroups(parsed.svg);
  const targetGroup = groups[layerIndex];
  if (!targetGroup) return svgString;

  const texts = targetGroup.querySelectorAll('text');
  const textEl = texts[textIndex];
  if (!textEl) return svgString;

  textEl.textContent = newValue;
  return serializeSvgDoc(parsed.svg);
}

export function updateSvgLayerColor(
  svgString: string,
  layerIndex: number,
  newColor: string
): string {
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(newColor)) return svgString;
  const parsed = parseSvgDoc(svgString);
  if (!parsed) return svgString;
  const groups = getDirectGroups(parsed.svg);
  const targetGroup = groups[layerIndex];
  if (!targetGroup) return svgString;

  const shapes = targetGroup.querySelectorAll('rect, circle, ellipse, polygon, path, polyline, text');
  let changed = false;
  for (const shape of Array.from(shapes)) {
    const fill = shape.getAttribute('fill');
    if (fill && fill !== 'none') {
      shape.setAttribute('fill', newColor);
      changed = true;
      break;
    }
  }
  if (!changed) {
    const lines = targetGroup.querySelectorAll('line, path, rect, circle');
    for (const line of Array.from(lines)) {
      if (line.getAttribute('stroke') && line.getAttribute('stroke') !== 'none') {
        line.setAttribute('stroke', newColor);
        changed = true;
      }
    }
  }
  if (!changed) {
    targetGroup.setAttribute('fill', newColor);
  }
  return serializeSvgDoc(parsed.svg);
}

export function ensureResponsiveSvg(svgString: string): string {
  const parsed = parseSvgDoc(svgString);
  if (!parsed) return svgString;
  const { svg } = parsed;
  if (!svg.getAttribute('viewBox')) {
    const w = parseFloat(svg.getAttribute('width') || '800') || 800;
    const h = parseFloat(svg.getAttribute('height') || '500') || 500;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  return serializeSvgDoc(svg);
}
