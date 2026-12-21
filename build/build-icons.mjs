// Builds icons.json from lucide-static (ISC) and simple-icons (CC0).
// Usage: node build-icons.mjs <lucide-static dir> <simple-icons dir> <out>
import fs from 'fs';
const [,, LU, SI, OUT] = process.argv;
const ui = {
  'Navigation': 'house menu search x check chevron-down chevron-up chevron-left chevron-right arrow-left arrow-right arrow-up arrow-down arrow-up-right external-link log-in log-out move-left move-right corner-down-left undo-2 redo-2 refresh-cw rotate-ccw maximize minimize ellipsis ellipsis-vertical grip-vertical panel-left sidebar layout-grid list filter sliders-horizontal settings',
  'Actions': 'plus minus pencil trash-2 copy clipboard save download upload share-2 send link unlink paperclip scissors printer eye eye-off lock lock-open key-round shield shield-check bookmark flag pin star heart thumbs-up thumbs-down zoom-in zoom-out power',
  'Communication': 'mail mail-open message-circle message-square messages-square phone phone-call phone-off at-sign inbox bell bell-off megaphone rss reply forward voicemail contact',
  'People': 'user user-plus user-minus user-check users circle-user smile frown baby person-standing hand-heart handshake accessibility',
  'Media': 'play pause circle-stop skip-forward skip-back rewind fast-forward volume-2 volume-x mic mic-off headphones music video video-off camera image images film tv radio podcast speaker airplay cast',
  'Files': 'file file-text file-code file-image file-video file-audio file-spreadsheet file-archive folder folder-open folder-plus archive book book-open notebook-pen sticky-note newspaper library',
  'Commerce': 'shopping-cart shopping-bag store credit-card wallet banknote coins receipt tag tags gift package truck badge-percent dollar-sign euro indian-rupee bitcoin piggy-bank chart-line chart-bar chart-pie trending-up trending-down',
  'Devices': 'smartphone tablet laptop monitor keyboard mouse printer-check hard-drive cpu server database wifi wifi-off bluetooth battery battery-charging plug usb watch gamepad-2 router',
  'Development': 'code code-xml terminal git-branch git-commit-horizontal git-merge git-pull-request github bug braces brackets binary cloud cloud-upload cloud-download globe network webhook blocks puzzle component layers box boxes container',
  'Time & weather': 'calendar calendar-days calendar-check clock alarm-clock timer hourglass history sun moon cloud-rain cloud-snow cloud-lightning wind thermometer umbrella snowflake droplet rainbow sunrise sunset flame zap',
  'Places & travel': 'map map-pin navigation compass locate globe-2 building building-2 hotel school hospital landmark plane car bus train-front bike ship rocket fuel tent mountain trees',
  'Design': 'palette brush paintbrush pen-tool pipette type bold italic underline align-left align-center align-right crop frame shapes square circle triangle hexagon pentagon spline wand-sparkles sparkles lightbulb',
  'Status': 'info circle-alert triangle-alert circle-check circle-x circle-help ban loader loader-circle badge-check award trophy medal crown target activity gauge',
  'Food & life': 'coffee cup-soda pizza apple cake utensils wine beer cookie leaf flower sprout paw-print dog cat fish bird dumbbell heart-pulse pill stethoscope gem glasses shirt',
};
const brands = {
  'India': 'paytm phonepe googlepay swiggy zomato jio airtel vodafone zerodha razorpay bookmyshow unacademy byjus hdfcbank icicibank axisbank tata tcs infosys wipro hcl relianceindustrieslimited mahindra indigo airindia bigbasket dunzo boat oyo amul zoho postman hasura ubereats indiansuperleague',
  'Social': 'facebook instagram x threads tiktok youtube snapchat pinterest reddit discord telegram whatsapp signal messenger tumblr mastodon bluesky twitch vimeo quora medium substack',
  'Big tech': 'google apple microsoft amazon meta netflix spotify android ios windows linux ubuntu samsung huawei xiaomi sony nvidia intel amd openai anthropic',
  'Developer': 'github gitlab bitbucket git npm yarn pnpm nodedotjs deno bun python javascript typescript react vuedotjs angular svelte nextdotjs nuxt astro vite webpack tailwindcss bootstrap sass docker kubernetes vercel netlify cloudflare firebase supabase mongodb postgresql mysql redis graphql rust go php ruby kotlin swift flutter dart java stackoverflow',
  'Design': 'figma framer sketch canva dribbble behance notion obsidian miro blender unsplash',
  'Work & money': 'slack trello asana jira confluence linear zoom googlemeet dropbox googledrive gmail paypal stripe visa mastercard americanexpress applepay googlepay bitcoin ethereum shopify wordpress wix squarespace airbnb uber',
  'Media & games': 'steam epicgames playstation nintendoswitch roblox applemusic soundcloud youtubemusic deezer primevideo hbo crunchyroll',
};
const read = p => fs.readFileSync(p, 'utf8');
const out = [], miss = [];
const seen = new Set();
for (const [cat, names] of Object.entries(ui)) for (const n of names.split(' ')) {
  const p = `${LU}/icons/${n}.svg`;
  if (!fs.existsSync(p) || seen.has('u'+n)) { if(!fs.existsSync(p)) miss.push('lucide:'+n); continue; }
  seen.add('u'+n);
  const body = read(p).replace(/<!--[\s\S]*?-->/g,'').replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'').replace(/\s*\n\s*/g,'').trim();
  out.push({ n, l: n.replace(/-/g,' '), c: cat, s: 'ui', b: body });
}
const meta = JSON.parse(read(`${SI}/data/simple-icons.json`));
const list = Array.isArray(meta) ? meta : meta.icons;
const slug = t => t.toLowerCase().replace(/\+/g,'plus').replace(/\./g,'dot').replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
const bySlug = Object.fromEntries(list.map(i => [i.slug || slug(i.title), i]));
for (const [cat, names] of Object.entries(brands)) for (const n of names.split(' ')) {
  const p = `${SI}/icons/${n}.svg`, m = bySlug[n];
  if (!fs.existsSync(p) || seen.has('b'+n)) { if(!fs.existsSync(p)) miss.push('brand:'+n); continue; }
  seen.add('b'+n);
  const d = read(p).match(/ d="([^"]+)"/)[1];
  out.push({ n, l: m?.title || n, c: cat, s: 'brand', b: d, h: m?.hex });
}
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('ui', out.filter(i=>i.s==='ui').length, 'brand', out.filter(i=>i.s==='brand').length, 'bytes', fs.statSync(OUT).size);
console.log('missing', miss.join(' '));
