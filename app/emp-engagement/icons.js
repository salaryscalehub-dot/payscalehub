// Line icons and the coloured pieces built from them: icon tiles, page heads and card heads, after the look of the Google tool.
window.EngIcons = (function () {
  const { el } = PSH, NS = 'http://www.w3.org/2000/svg';
  const PATHS = {
    chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.500-6s6.500 2.400 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2.200.8 3.500 2.700 3.500 5.500',
    building: 'M4 21V4h10v17M14 9h6v12M2 21h20M7.500 8h3M7.500 12h3M7.500 16h3M17 13h.01M17 17h.01', file: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6', layers: 'M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5', calendar: 'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5',
    percent: 'M19 5L5 19M7 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM17 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z', alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 12h.01', clipboard: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4', star: 'M12 3l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800l-5.400 2.900 1.100-6.100L3.200 9.400l6.100-.8z', list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
    download: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4 20h16', refresh: 'M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5', link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500', stop: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9h6v6H9z', play: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8.500l5.500 3.500-5.500 3.500z',
    mail: 'M3 6h18v13H3zM3 7l9 7 9-7', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2', question: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.8.4-1.200 1-1.200 1.800M12 16.500h.01', check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.500l2.700 2.700L16 9.500', send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
    eye: 'M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', edit: 'M4 20h4L20 8l-4-4L4 16zM13.500 6.500l4 4', plus: 'M12 5v14M5 12h14', pulse: 'M3 12h4l3-8 4 16 3-8h4', number: 'M5 9h15M4 15h15M10 4L8 20M16 4l-2 16'
  };
  function icon(name) {
    const svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v);
    p.setAttribute('d', PATHS[name]); svg.append(p); return svg;
  }
  // tone: blue (default), green, red, amber, violet, cyan
  const tile = (name, tone) => el('span', { class: 'tile ' + (tone || '') }, icon(name));
  const pageHead = (name, title, lead, ...actions) => el('div', { class: 'page-head' }, el('div', { class: 'page-title' }, tile(name), el('div', {}, title.nodeType ? title : el('h1', {}, title), el('p', { class: 'lead' }, lead))), actions.some(Boolean) && el('div', { class: 'foot' }, actions));
  const cardHead = (name, title, note, extra, tone) => el('div', { class: 'card-head' }, tile(name, tone), el('div', {}, el('h2', {}, title), note && el('p', { class: 'hint' }, note)), extra);
  return { icon, tile, pageHead, cardHead };
})();
