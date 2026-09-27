// High-Roller Casino & Balatro Style Vector Character Avatars (PP)
// Crisp responsive SVG portraits for all players and bots

export const AVATAR_ROSTER = [
  {
    id: 'cowboy',
    title: 'Kovboy Jack',
    subtitle: 'Hızlı Tetik',
    themeColor: '#ff9f43',
    bgGrad: 'linear-gradient(135deg, #482006, #1f0b02)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Background Glow -->
        <circle cx="32" cy="32" r="28" fill="#592507" opacity="0.4" />
        <!-- Wide Stetson Hat Brim -->
        <ellipse cx="32" cy="22" rx="28" ry="8" fill="#d35400" stroke="#f39c12" stroke-width="1.5" />
        <!-- Hat Crown -->
        <path d="M18 22 C18 10 24 6 32 6 C40 6 46 10 46 22 Z" fill="#b94600" />
        <!-- Gold Hatband & Buckle -->
        <path d="M19 21 C24 19 40 19 45 21" stroke="#f1c40f" stroke-width="2.5" />
        <rect x="30" y="19" width="4" height="4" fill="#f39c12" stroke="#fff" stroke-width="0.8" />
        <!-- Face -->
        <path d="M22 24 C22 36 26 44 32 44 C38 44 42 36 42 24 Z" fill="#e0a96d" />
        <!-- Shaded Eyes / Cool Stare -->
        <ellipse cx="27" cy="29" rx="3.5" ry="1.8" fill="#2c1609" />
        <ellipse cx="37" cy="29" rx="3.5" ry="1.8" fill="#2c1609" />
        <circle cx="27.5" cy="28.5" r="0.8" fill="#f1c40f" />
        <circle cx="37.5" cy="28.5" r="0.8" fill="#f1c40f" />
        <!-- Nose -->
        <path d="M31 31 L32 35 L34 35" stroke="#99582a" stroke-width="1.2" stroke-linecap="round" />
        <!-- Confident Smile & Cigar -->
        <path d="M28 38 Q32 41 36 38" stroke="#522e15" stroke-width="1.5" stroke-linecap="round" />
        <line x1="36" y1="38" x2="43" y2="40" stroke="#795548" stroke-width="2.5" stroke-linecap="round" />
        <circle cx="43.5" cy="40" r="1.2" fill="#e74c3c" />
        <!-- Wild Bandana Scarf -->
        <path d="M21 41 L32 54 L43 41 C37 45 27 45 21 41 Z" fill="#c0392b" stroke="#e74c3c" stroke-width="1" />
        <path d="M28 44 L32 49 L36 44" stroke="#f1c40f" stroke-width="1" stroke-linecap="round" />
      </svg>
    `
  },
  {
    id: 'outlaw_skull',
    title: 'Azrail Frank',
    subtitle: 'Ölümcül Blöfçü',
    themeColor: '#ff4757',
    bgGrad: 'linear-gradient(135deg, #440a10, #180305)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#4a0e17" opacity="0.5" />
        <!-- Bowler Saloon Hat -->
        <ellipse cx="32" cy="20" rx="26" ry="6" fill="#1e272e" stroke="#c0392b" stroke-width="1.5" />
        <path d="M20 20 C20 9 25 7 32 7 C39 7 44 9 44 20 Z" fill="#2f3640" />
        <rect x="20" y="18" width="24" height="2.5" fill="#e74c3c" />
        <!-- Skull Face -->
        <path d="M22 22 C22 34 24 40 28 42 L28 48 C28 50 36 50 36 48 L36 42 C40 40 42 34 42 22 Z" fill="#ecf0f1" stroke="#bdc3c7" stroke-width="1.5" />
        <!-- Fiery Red Eye Sockets -->
        <ellipse cx="27" cy="29" rx="4" ry="5" fill="#0c1013" />
        <ellipse cx="37" cy="29" rx="4" ry="5" fill="#0c1013" />
        <circle cx="27" cy="29" r="1.8" fill="#ff4757" />
        <circle cx="37" cy="29" r="1.8" fill="#ff4757" />
        <!-- Nasal Cavity (Inverted Spade) -->
        <path d="M32 34 L30 38 L34 38 Z" fill="#0c1013" />
        <!-- Skull Teeth with Gold Tooth -->
        <line x1="28" y1="45" x2="36" y2="45" stroke="#7f8c8d" stroke-width="1" />
        <line x1="30" y1="43" x2="30" y2="47" stroke="#7f8c8d" stroke-width="1" />
        <rect x="31.5" y="43" width="2" height="4" fill="#f1c40f" stroke="#e67e22" stroke-width="0.5" />
        <line x1="34" y1="43" x2="34" y2="47" stroke="#7f8c8d" stroke-width="1" />
        <!-- Crossbones Collar -->
        <circle cx="24" cy="52" r="3" fill="#ecf0f1" />
        <circle cx="40" cy="52" r="3" fill="#ecf0f1" />
      </svg>
    `
  },
  {
    id: 'jester',
    title: 'Deli Joker',
    subtitle: 'Kaos Efendisi',
    themeColor: '#a55eea',
    bgGrad: 'linear-gradient(135deg, #2c0b4d, #0d021a)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#3b1166" opacity="0.4" />
        <!-- 3-Pronged Jester Cap -->
        <path d="M18 24 C10 16 6 8 10 4 C16 4 22 14 26 22 Z" fill="#8854d0" />
        <circle cx="10" cy="4" r="3.5" fill="#fed330" />
        <path d="M46 24 C54 16 58 8 54 4 C48 4 42 14 38 22 Z" fill="#eb3b5a" />
        <circle cx="54" cy="4" r="3.5" fill="#fed330" />
        <path d="M26 20 C28 10 32 4 32 4 C32 4 36 10 38 20 Z" fill="#20bf6b" />
        <circle cx="32" cy="4" r="3.5" fill="#fed330" />
        <!-- Cap Band -->
        <path d="M16 23 C24 20 40 20 48 23 L47 26 C39 24 25 24 17 26 Z" fill="#fed330" />
        <!-- Porcelain Face Mask -->
        <path d="M22 25 C22 38 26 46 32 46 C38 46 42 38 42 25 Z" fill="#f5f6fa" stroke="#dcdde1" stroke-width="1.2" />
        <!-- Jester Diamond Eye Tattoo -->
        <path d="M27 25 L29 29 L27 33 L25 29 Z" fill="#8854d0" />
        <path d="M37 25 L39 29 L37 33 L35 29 Z" fill="#eb3b5a" />
        <circle cx="27" cy="29" r="1.5" fill="#000" />
        <circle cx="37" cy="29" r="1.5" fill="#000" />
        <!-- Wide Red Puppet Smile -->
        <path d="M25 38 Q32 45 39 38" stroke="#eb3b5a" stroke-width="2.5" stroke-linecap="round" fill="none" />
        <circle cx="25" cy="38" r="1.5" fill="#eb3b5a" />
        <circle cx="39" cy="38" r="1.5" fill="#eb3b5a" />
        <!-- Card Collar Ruffle -->
        <path d="M18 48 L25 43 L32 49 L39 43 L46 48 L32 55 Z" fill="#fed330" stroke="#f7b731" stroke-width="1" />
      </svg>
    `
  },
  {
    id: 'baron',
    title: 'Baron Viktor',
    subtitle: 'Masa Sahibi',
    themeColor: '#ffd32a',
    bgGrad: 'linear-gradient(135deg, #443203, #191201)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#523d06" opacity="0.4" />
        <!-- High Silk Top Hat -->
        <ellipse cx="32" cy="22" rx="26" ry="6" fill="#181a1b" stroke="#d4af37" stroke-width="1.2" />
        <rect x="20" y="7" width="24" height="15" fill="#242729" />
        <rect x="20" y="19" width="24" height="3" fill="#d4af37" />
        <!-- Elegant Face -->
        <path d="M23 23 C23 35 27 43 32 43 C37 43 41 35 41 23 Z" fill="#f3d3b3" />
        <!-- Golden Monocle on Left Eye -->
        <circle cx="28" cy="29" r="4.5" fill="none" stroke="#f1c40f" stroke-width="1.8" />
        <line x1="32.5" y1="30" x2="35" y2="40" stroke="#f1c40f" stroke-width="1" />
        <circle cx="28" cy="29" r="1.8" fill="#181a1b" />
        <circle cx="36" cy="29" r="1.8" fill="#181a1b" />
        <!-- Handlebar Aristocrat Mustache -->
        <path d="M25 36 C28 34 31 36 32 37 C33 36 36 34 39 36 C42 37 41 40 38 39 C34 38 32.5 39 32 39 C31.5 39 30 38 26 39 C23 40 22 37 25 36 Z" fill="#2c1d11" />
        <!-- Tuxedo Bow Tie & Gold Medal -->
        <path d="M22 46 L32 50 L42 46 L32 56 Z" fill="#181a1b" />
        <path d="M28 47 L32 49 L36 47 L32 51 Z" fill="#d4af37" />
      </svg>
    `
  },
  {
    id: 'duchess',
    title: 'Kraliçe Lola',
    subtitle: 'Kumarhane Hanımefendisi',
    themeColor: '#ff6b81',
    bgGrad: 'linear-gradient(135deg, #4d0b28, #1a030d)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#540f2d" opacity="0.4" />
        <!-- Elaborate Dark Hair & Peacock Feather -->
        <path d="M18 26 C16 14 24 8 32 8 C40 8 48 14 46 26 C44 20 20 20 18 26 Z" fill="#1a1118" />
        <path d="M42 16 C48 8 52 4 54 2 C50 8 46 14 43 18 Z" fill="#2ed573" stroke="#ffa502" stroke-width="1" />
        <!-- Golden Tiara / Headband with Ruby -->
        <path d="M19 18 C26 15 38 15 45 18" stroke="#ffd32a" stroke-width="2.5" />
        <circle cx="32" cy="16" r="3" fill="#ff4757" stroke="#fff" stroke-width="0.8" />
        <!-- Glamorous Face -->
        <path d="M23 21 C23 34 27 43 32 43 C37 43 41 34 41 21 Z" fill="#fcdbbd" />
        <!-- Seductive Winged Eyeliner -->
        <path d="M25 28 Q28 26 30 28" stroke="#1a1118" stroke-width="1.8" stroke-linecap="round" />
        <path d="M34 28 Q36 26 39 28" stroke="#1a1118" stroke-width="1.8" stroke-linecap="round" />
        <circle cx="28" cy="29" r="1.6" fill="#10ac84" />
        <circle cx="36" cy="29" r="1.6" fill="#10ac84" />
        <!-- Beauty Mark & Red Lips -->
        <circle cx="37" cy="34" r="0.8" fill="#1a1118" />
        <path d="M29 37 Q32 40 35 37" fill="#ee5253" stroke="#b33939" stroke-width="1" />
        <!-- Emerald Earrings & Velvet Choker -->
        <circle cx="20" cy="32" r="2.5" fill="#10ac84" stroke="#ffd32a" stroke-width="0.8" />
        <circle cx="44" cy="32" r="2.5" fill="#10ac84" stroke="#ffd32a" stroke-width="0.8" />
        <rect x="26" y="44" width="12" height="3" fill="#1a1118" />
        <circle cx="32" cy="45.5" r="1.8" fill="#ffd32a" />
      </svg>
    `
  },
  {
    id: 'cyber_dealer',
    title: 'Siber Krupiye',
    subtitle: 'Kusursuz Hesaplayıcı',
    themeColor: '#00d2d3',
    bgGrad: 'linear-gradient(135deg, #03363d, #011317)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#05454d" opacity="0.4" />
        <!-- Translucent Green Poker Visor -->
        <path d="M14 20 C20 14 44 14 50 20 L46 25 C39 21 25 21 18 25 Z" fill="#10ac84" opacity="0.85" stroke="#1dd1a1" stroke-width="1.5" />
        <path d="M16 20 C24 18 40 18 48 20" stroke="#00d2d3" stroke-width="2" />
        <!-- Chrome Robot Face -->
        <path d="M22 22 L22 36 L26 44 L38 44 L42 36 L42 22 Z" fill="#718093" stroke="#dcdde1" stroke-width="1.5" />
        <!-- Glowing Cyan Cyber Visor Eyes -->
        <rect x="24" y="27" width="16" height="5" rx="1.5" fill="#01a3a4" stroke="#00d2d3" stroke-width="1.2" />
        <line x1="25" y1="29.5" x2="39" y2="29.5" stroke="#ffffff" stroke-width="1.5" />
        <!-- Synthetic Audio Speaker / Mouth -->
        <rect x="28" y="37" width="8" height="2" fill="#2f3640" />
        <line x1="30" y1="38" x2="34" y2="38" stroke="#00d2d3" stroke-width="0.8" />
        <!-- Cybernetic Circuit Marks -->
        <path d="M22 30 L18 30 L16 35" stroke="#00d2d3" stroke-width="1.2" stroke-linecap="round" />
        <path d="M42 30 L46 30 L48 35" stroke="#00d2d3" stroke-width="1.2" stroke-linecap="round" />
        <!-- Formal Dealer Bowtie -->
        <path d="M25 47 L32 50 L39 47 L32 53 Z" fill="#222f3e" stroke="#00d2d3" stroke-width="1" />
      </svg>
    `
  },
  {
    id: 'fox',
    title: 'Tilki Sam',
    subtitle: 'Kurnaz Kumarbaz',
    themeColor: '#ff9f1a',
    bgGrad: 'linear-gradient(135deg, #442202, #1a0b01)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#522a03" opacity="0.4" />
        <!-- Pointed Fox Ears with Inner Pink -->
        <path d="M16 26 L22 8 L30 20 Z" fill="#e67e22" stroke="#d35400" stroke-width="1.2" />
        <path d="M19 22 L22 12 L26 18 Z" fill="#f8a5c2" />
        <path d="M48 26 L42 8 L34 20 Z" fill="#e67e22" stroke="#d35400" stroke-width="1.2" />
        <path d="M45 22 L42 12 L38 18 Z" fill="#f8a5c2" />
        <!-- Fox Face Structure -->
        <path d="M20 22 C20 32 25 44 32 46 C39 44 44 32 44 22 Z" fill="#e67e22" />
        <!-- White Muzzle Cheeks -->
        <path d="M22 32 C22 42 27 45 32 45 C37 45 42 42 42 32 C38 36 26 36 22 32 Z" fill="#f5f6fa" />
        <!-- Sly Golden Slit Eyes -->
        <ellipse cx="26" cy="27" rx="3.5" ry="2" fill="#f1c40f" />
        <ellipse cx="38" cy="27" rx="3.5" ry="2" fill="#f1c40f" />
        <line x1="26" y1="25.5" x2="26" y2="28.5" stroke="#1e272e" stroke-width="1.5" />
        <line x1="38" y1="25.5" x2="38" y2="28.5" stroke="#1e272e" stroke-width="1.5" />
        <!-- Black Nose -->
        <path d="M30 40 L34 40 L32 42 Z" fill="#1e272e" />
        <!-- Playing Card Clutched in Teeth -->
        <rect x="30" y="41" width="12" height="8" rx="1" fill="#fff" stroke="#c0392b" stroke-width="0.8" transform="rotate(-15 30 41)" />
        <text x="33" y="47" font-size="6" font-weight="bold" fill="#c0392b" transform="rotate(-15 30 41)">A♠</text>
      </svg>
    `
  },
  {
    id: 'detective',
    title: 'Dedektif Mark',
    subtitle: 'Yalan Avcısı',
    themeColor: '#70a1ff',
    bgGrad: 'linear-gradient(135deg, #0d254c, #030b17)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#133366" opacity="0.4" />
        <!-- Fedora Hat Cast in Shadow -->
        <ellipse cx="32" cy="22" rx="26" ry="7" fill="#2f3542" stroke="#57606f" stroke-width="1.2" />
        <path d="M21 21 C21 11 25 8 32 8 C39 8 43 11 43 21 Z" fill="#1e242d" />
        <rect x="21" y="19" width="22" height="2.5" fill="#1e90ff" />
        <!-- Shaded Face with Glowing Smoke Pipe -->
        <path d="M23 23 C23 34 27 42 32 42 C37 42 41 34 41 23 Z" fill="#d2b48c" />
        <!-- Shadow over Eyes -->
        <path d="M22 23 L42 23 L32 30 Z" fill="#1e242d" opacity="0.65" />
        <circle cx="28" cy="27" r="1.5" fill="#70a1ff" />
        <circle cx="36" cy="27" r="1.5" fill="#70a1ff" />
        <!-- Pipe in Mouth -->
        <path d="M30 36 L24 37 C22 37 20 35 20 32 L20 30" stroke="#747d8c" stroke-width="2" stroke-linecap="round" fill="none" />
        <rect x="18" y="28" width="5" height="5" rx="1" fill="#8854d0" stroke="#a55eea" stroke-width="1" />
        <circle cx="20.5" cy="28" r="1.5" fill="#ff4757" />
        <!-- Swirling Smoke -->
        <path d="M19 25 Q15 20 18 16 Q21 12 17 8" stroke="#a4b0be" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.75" />
        <!-- Trenchcoat Collar -->
        <path d="M20 44 L32 54 L44 44 L40 56 L24 56 Z" fill="#2f3542" stroke="#57606f" stroke-width="1.2" />
      </svg>
    `
  },
  {
    id: 'wolf',
    title: 'Bozkurt Rex',
    subtitle: 'Yalnız Savaşçı',
    themeColor: '#2ed573',
    bgGrad: 'linear-gradient(135deg, #093318, #021207)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#0d4a23" opacity="0.4" />
        <!-- Cyber Wolf Ears with Neon Edge -->
        <path d="M15 24 L21 7 L29 19 Z" fill="#2f3640" stroke="#2ed573" stroke-width="1.5" />
        <path d="M49 24 L43 7 L35 19 Z" fill="#2f3640" stroke="#2ed573" stroke-width="1.5" />
        <!-- Wolf Head Structure -->
        <path d="M19 22 C19 34 25 45 32 47 C39 45 45 34 45 22 Z" fill="#353b48" stroke="#718093" stroke-width="1.2" />
        <!-- Intense Glowing Emerald Eyes -->
        <polygon points="23,26 29,24 28,29" fill="#2ed573" />
        <polygon points="41,26 35,24 36,29" fill="#2ed573" />
        <circle cx="26" cy="26" r="1.2" fill="#fff" />
        <circle cx="38" cy="26" r="1.2" fill="#fff" />
        <!-- Battle Scar over Right Eye -->
        <line x1="39" y1="21" x2="35" y2="33" stroke="#e84118" stroke-width="1.8" stroke-linecap="round" />
        <!-- Snout & Cyber Fangs -->
        <path d="M26 32 L32 41 L38 32 Z" fill="#1e272e" />
        <circle cx="32" cy="38" r="2" fill="#2ed573" />
        <!-- Gold Tooth -->
        <path d="M29 42 L30 45 L31 42 Z" fill="#fff" />
        <path d="M33 42 L34 45 L35 42 Z" fill="#ffd32a" />
        <!-- Spiked Collar -->
        <rect x="22" y="47" width="20" height="5" rx="1" fill="#1e272e" stroke="#2ed573" stroke-width="1" />
        <polygon points="26,47 27,44 28,47" fill="#f5f6fa" />
        <polygon points="31,47 32,44 33,47" fill="#f5f6fa" />
        <polygon points="36,47 37,44 38,47" fill="#f5f6fa" />
      </svg>
    `
  },
  {
    id: 'shadow',
    title: 'Gölge Hayalet',
    subtitle: 'Karanlık Suikastçı',
    themeColor: '#e056fd',
    bgGrad: 'linear-gradient(135deg, #3d0545, #140117)',
    svg: `
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="28" fill="#480852" opacity="0.4" />
        <!-- Deep Assassin Hood -->
        <path d="M16 38 C14 18 20 8 32 6 C44 8 50 18 48 38 C42 46 22 46 16 38 Z" fill="#130f1c" stroke="#be2edd" stroke-width="1.5" />
        <!-- Dark Void Under Hood -->
        <ellipse cx="32" cy="30" rx="13" ry="12" fill="#09060d" />
        <!-- Glowing Purple Gaze -->
        <ellipse cx="27" cy="28" rx="3.5" ry="1.2" fill="#e056fd" />
        <ellipse cx="37" cy="28" rx="3.5" ry="1.2" fill="#e056fd" />
        <circle cx="27" cy="28" r="0.8" fill="#ffffff" />
        <circle cx="37" cy="28" r="0.8" fill="#ffffff" />
        <!-- Ninja Face Mask with Spade Crest -->
        <path d="M23 33 C23 43 27 47 32 47 C37 47 41 43 41 33 Z" fill="#221b2e" />
        <!-- Mini Spade Emblem -->
        <path d="M32 37 C30 39 29 41 31 42 C33 42 32 40 32 37 Z" fill="#e056fd" />
        <!-- Crossed Throwing Cards on Chest -->
        <rect x="25" y="48" width="6" height="9" rx="1" fill="#fff" stroke="#be2edd" stroke-width="0.8" transform="rotate(-20 25 48)" />
        <rect x="33" y="46" width="6" height="9" rx="1" fill="#fff" stroke="#e056fd" stroke-width="0.8" transform="rotate(20 33 46)" />
      </svg>
    `
  }
];

// Seat color scheme (Seat 0 = Gold, Seat 1 = Cyan, Seat 2 = Emerald/Green, Seat 3 = Violet/Magenta)
export const SEAT_COLORS = [
  { border: '#ffd32a', bg: 'rgba(255, 211, 42, 0.18)', label: '#ffd32a', tag: 'P1' },
  { border: '#4bcffa', bg: 'rgba(75, 207, 250, 0.18)', label: '#4bcffa', tag: 'P2' },
  { border: '#2ed573', bg: 'rgba(46, 213, 115, 0.18)', label: '#2ed573', tag: 'P3' },
  { border: '#e056fd', bg: 'rgba(224, 86, 253, 0.18)', label: '#e056fd', tag: 'P4' },
];

/**
 * Deterministically select an avatar for any player based on seat and ID/name
 */
export function getAvatarForPlayer(player = {}, seatIndex = 0) {
  const actualSeat = Number(player.seat !== undefined ? player.seat : seatIndex) || 0;

  // If specific bot personality
  if (player.isBot) {
    if (player.botType === 'GAMBLER') return AVATAR_ROSTER[0]; // Cowboy
    if (player.botType === 'ANALYST') return AVATAR_ROSTER[5]; // Cyber Dealer
    if (player.botType === 'WILDCARD') return AVATAR_ROSTER[1]; // Skull Outlaw
  }

  // Stable hash based on player id / name
  const seedString = String(player.id || player.name || `seat_${actualSeat}`);
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    hash = (hash << 5) - hash + seedString.charCodeAt(i);
    hash |= 0;
  }

  const rosterIndex = Math.abs(hash + actualSeat * 3) % AVATAR_ROSTER.length;
  return AVATAR_ROSTER[rosterIndex];
}

/**
 * Render player profile picture circle with seat number tag
 */
export function renderAvatarHTML(avatar, seatIndex = 0, size = 42, showBadge = true) {
  const seatDef = SEAT_COLORS[seatIndex % SEAT_COLORS.length];
  const num = seatIndex + 1;

  return `
    <div class="player-pp-container" style="--seat-color: ${seatDef.border}; width: ${size}px; height: ${size}px;">
      <div class="player-pp-frame" style="background: ${avatar.bgGrad}; border-color: ${seatDef.border};">
        ${avatar.svg}
      </div>
      ${showBadge ? `
        <div class="player-seat-badge" style="background: ${seatDef.border}; color: #0a100d;">
          #${num}
        </div>
      ` : ''}
    </div>
  `;
}
