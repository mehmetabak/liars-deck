// Lightweight TR / EN internationalization module

const STORAGE_KEY = 'liars_deck_lang';

export const TRANSLATIONS = {
  tr: {
    // Top HUD & Controls
    title_fullscreen: 'Tam Ekran (F11)',
    title_audio: 'Ses Aç/Kapat',
    title_settings: 'Ayarlar & CRT',
    title_lang: 'Dili Değiştir (TR / EN)',

    // Seats & Cards
    you_tag: '(SEN)',
    seat_ready: 'Hazır',
    seat_eliminated: 'ELENDİ',
    seat_cards: '{count} Kart',
    seat_host_default: 'Masa Sahibi',
    seat_player_default: 'Oyuncu',
    seat_you_default: 'Sen',

    // Dashboard Panels
    dash_target_label: 'HEDEF KART',
    dash_target_hint: 'Hedef kart veya Joker sürün',
    dash_roulette_label: 'RUS RULETİ',
    dash_chamber_sub: '{remaining} haznede {bullets} canlı kurşun var',
    rank_aces: 'ASLAR (A)',
    rank_kings: 'PAPAZLAR (K)',
    rank_queens: 'KIZLAR (Q)',

    // Action Dock
    btn_play_cards: 'KARTLARI SÜR',
    btn_pass_empty: 'PAS GEÇ (Kartın Yok)',
    btn_call_liar: 'YALANCISIN!',
    gambit_burn_label: 'YAK',
    gambit_burn_title: 'Seçili kartı gizlice yok et (oyun başına 1)',
    gambit_retract_label: 'GERİ',
    gambit_retract_title: 'Son attığın kartları geri çek (tur başına 1)',
    gambit_shield_label: 'KALE',
    gambit_shield_title: 'Joker ile KALE: Rulet riskini yarıya düşür',
    gambit_pressure_label: 'BASKI',
    gambit_pressure_title: 'Joker ile BASKILAMA: Rakibi 2 kart oynamaya zorla',
    gambit_token_title: 'Safe Token: Ruletten kurtulunca kazanırsın',

    // Bid Phase
    bid_header: 'İHALE: BU ELİN HEDEFİNİ SEÇ',
    bid_aces: 'ASLAR',
    bid_kings: 'PAPAZLAR',
    bid_queens: 'KIZLAR',
    bid_pass: 'PAS GEÇ',
    bid_waiting: 'Sıradaki oyuncu bekleniyor...',
    bid_your_turn: 'Hedef kart teklifinizi seçin veya PAS geçin.',
    bid_other_turn: '{name} teklif veriyor...',

    // Security Gate
    sec_title: 'GİZLİ KULÜP GİRİŞİ',
    sec_desc: 'Bu masaya sadece davetliler girebilir. Devam etmek için giriş parolanızı yazın.',
    sec_placeholder: 'PAROLA...',
    sec_submit: 'KAPIYI AÇ (GİRİŞ)',
    sec_error: 'HATALI PAROLA! ERİŞİM REDDEDİLDİ.',
    sec_hint: 'Parolayı Ayarlar bölümünden veya .env üzerinden değiştirebilirsiniz.',

    // Lobby Modal
    lobby_title: 'MASA SEÇİMİ',
    lobby_saved_found: 'ÖNCEKİ ODA BULUNDU:',
    lobby_saved_host_tag: 'ESKİ KURDUĞUN ODA',
    lobby_saved_guest_tag: 'MİSAFİR',
    lobby_resume_host: 'ESKİ ODAMI AÇ (#{code})',
    lobby_resume_guest: 'TEKRAR KATIL (#{code})',
    lobby_forget_room: 'BU ODAYI UNUT',
    lobby_connecting_default: 'Odaya bağlanılıyor...',
    lobby_err_title: 'BAĞLANTI HATASI RAPORU',
    lobby_err_close: 'KAPAT',
    lobby_err_copy: 'HATAYI KOPYALA',
    lobby_name_placeholder: 'İSMİNİZ (Örn: Oyuncu)',
    lobby_code_placeholder: 'ODA KODU (Örn: 7824)',
    lobby_btn_join: 'KATIL',
    lobby_lives_label: 'BAŞLANGIÇ CANI (RUS RULETİ HAKKI):',
    lobby_lives_2: '●● 2 CAN (STANDART)',
    lobby_lives_1: '● 1 CAN (TEK KURŞUN)',
    lobby_lives_val: '{count} CAN',
    lobby_bullets_label: 'SİLAH KURŞUN SAYISI:',
    lobby_bullets_val: '{count} / 6 KURŞUN (%{percent})',
    lobby_btn_create: 'YENİ ÇOK OYUNCULU ODA KUR',
    lobby_btn_solo: 'BOTLARLA HEMEN OYNA (TEK KİŞİLİK)',
    lobby_invite_detected: 'Davet bağlantısı algılandı: Oda #{code}',
    lobby_invite_prompt: "Davet bağlantısı: Oda #{code}. Katıl'a basarak oyuna girin!",
    lobby_old_host_hint: "Başka bir odaya katılmak için kodu girip KATIL'a basın.",
    lobby_session_forgotten: 'Eski oturum silindi. Temiz yeni oyun kurabilirsiniz.',
    lobby_creating_room: 'Yeni masa kuruluyor ve sinyal sunucusuna bağlanılıyor...',
    lobby_joining_room: '[1/3] Oda #{code} aranıyor ve bağlanılıyor...',
    lobby_code_required_title: 'ODA KODU GEREKLİ',
    lobby_code_required_msg: 'Lütfen bağlanmak istediğiniz 4 haneli masa kodunu girin (Örn: 7824).',
    lobby_create_error_title: 'ODA KURMA HATASI',
    lobby_join_error_title: 'BAĞLANTI HATASI',
    lobby_reconnect_error_title: 'YENİDEN BAĞLANMA HATASI',

    // Staging Room
    staging_subtitle: 'ONLINE MASA HAZIRLIĞI',
    staging_code_label: 'ODA KODU:',
    staging_copy_code: 'KODU KOPYALA',
    staging_copy_link: 'LİNKİ KOPYALA',
    staging_code_copied: 'ODA KODU KOPYALANDI: {code}',
    staging_link_copied: 'DAVET LİNKİ KOPYALANDI!',
    staging_syncing: 'MASA BİLGİLERİ SENKRONİZE EDİLİYOR...',
    staging_mode_label: 'OYUN MODU:',
    staging_mode_classic: 'KLASİK',
    staging_mode_gambit: 'GAMBİT',
    staging_gambit_title: 'GAMBİT MODU — STRATEJİK KURALLAR',
    staging_gambit_r1: 'İhale: Her tur başı hedef kartı oyuncular seçer',
    staging_gambit_r2: 'Kart Yak: 1 kartı gizlice yok et (oyun başına 1 hak)',
    staging_gambit_r3: 'Geri Çek: Son oynadığın kartları geri al (tur başına 1)',
    staging_gambit_r4: 'Koz: Joker ile KALE (risk ↓) veya BASKILAMA (rakip 2 kart zorla)',
    staging_gambit_r5: 'Token: Ruletten kurtulunca token kazan, sonraki rulette kullan',
    staging_lives_label: 'BAŞLANGIÇ CANI:',
    staging_log_solo: 'Botlarla oyuna hazırsınız. Kuralları seçip oyunu başlatabilirsiniz.',
    staging_log_online: 'Oda hazır! Arkadaşlarınızla kodu paylaşın veya oyunu başlatın.',
    staging_btn_start: 'OYUNU BAŞLAT',
    staging_btn_close_room: 'ODAYI KAPAT',
    staging_guest_waiting: 'Masa sahibinin oyunu başlatması bekleniyor...',
    staging_btn_leave: 'ODADAN AYRIL',
    staging_solo_code: 'SOLO (BOTLAR)',
    staging_seat_num: 'KOLTUK #{num}',
    staging_role_host: 'KURUCU',
    staging_role_player: 'OYUNCU',
    staging_role_bot: 'YAPAY ZEKA',
    staging_role_empty: 'BOŞ',
    staging_status_ready: 'HAZIR',
    staging_status_connected: 'BAĞLANDI',
    staging_status_reconnecting: 'YENİDEN BAĞLANIYOR...',
    staging_empty_seat: 'Boş Koltuk',
    staging_waiting_player: 'Oyuncu Bekleniyor...',
    staging_btn_add_bot: '+ BOT EKLE',
    staging_btn_remove_bot: 'KOLTUĞU BOŞALT',
    staging_joined_toast: 'ODAYA KATILDINIZ! (Koltuk #{seat})',
    bot_desc_gambler: 'Kumarbaz • Agresif',
    bot_desc_analyst: 'Analist • Matematiksel',
    bot_desc_wildcard: 'Dengesiz • Kaotik',
    bot_desc_default: 'Yapay Zeka',

    // Roulette HUD
    roulette_danger_tag: 'RUS RULETİ // ÖLÜMCÜL RİSK',
    roulette_victim_you: 'NAMLU ŞAKAKLARINDA! (SEN)',
    roulette_victim_other: '{name} NAMLUYA KARŞI!',
    roulette_sub_you: 'Tetiği çekmek için butona dokun! Haznede canlı kurşun olabilir...',
    roulette_sub_other: '{name} elini silaha götürüyor. Tetiği çekmesi bekleniyor...',
    roulette_risk_badge: 'RİSK: {odds}',
    roulette_odds_pct: '%{percent} PATLAMA İHTİMALİ',
    roulette_cock_ready: 'HOROZ GERİDE // TETİK KURULU',
    roulette_cock_waiting: 'OYUNCUNUN TETİĞİ ÇEKMESİ BEKLENİYOR...',
    roulette_btn_trigger: 'TETİĞİ ÇEK',
    roulette_btn_firing: 'ATEŞLENİYOR...',
    roulette_btn_hint: 'DOKUN VE ATEŞLE',
    roulette_token_btn: 'SAFE TOKEN KULLAN ({count} ADET)',
    roulette_spectator_line: 'tetiği çekiyor...',
    roulette_spectator_sub: 'Nefesler tutuldu, namludan alev mi çıkacak klik mi?',

    // Settings Modal
    settings_title: 'AYARLAR',
    settings_desc: 'Dil, CRT filtresi, giriş parolası ve isteğe bağlı TURN relay ayarlarını buradan düzenleyebilirsiniz.',
    settings_lang_title: 'DİL / LANGUAGE',
    settings_lang_desc: 'Arayüz dilini Türkçe veya İngilizce yapın',
    settings_crt_title: 'CRT TARAMA ÇİZGİLERİ',
    settings_crt_desc: 'Retro tüplü monitör efektini aç / kapat',
    settings_crt_on: 'AÇIK',
    settings_crt_off: 'KAPALI',
    settings_pass_label: 'GİRİŞ PAROLASI (OPSİYONEL):',
    settings_pass_placeholder: 'PAROLA BELİRLE (BOŞ = KAPALI)...',
    settings_turn_label: 'ÖZEL TURN RELAY API URL (OPSİYONEL — 4G/5G & FIREWALL):',
    settings_btn_save: 'KAYDET',
    settings_btn_close: 'KAPAT',
    settings_btn_lock: 'EKRANI KİLİTLE (ÇIKIŞ YAP)',
    settings_saved_alert: 'Ayarlar başarıyla kaydedildi!',

    // Victory Modal
    victory_title: 'ŞAMPİYON!',
    victory_subtitle: 'RUS RULETİNDEN SAĞ ÇIKAN TEK OYUNCU',
    victory_badge_you: '#{seat} ŞAMPİYON (SEN)',
    victory_badge_other: '#{seat} ŞAMPİYON',
    victory_winner_desc: 'Masadaki tüm rakipleri eledi!',
    victory_stat_rounds: 'TOPLAM EL / TUR',
    victory_stat_shots: 'ATEŞLENEN KURŞUN',
    victory_stat_lives: 'KALAN CAN',
    victory_btn_rematch: 'TEKRAR OYNA (LOBİYE DÖN)',
    victory_btn_leave: 'ODADAN AYRIL',
    victory_guest_waiting: 'Masa sahibinin lobiye dönmesi veya oyunu başlatması bekleniyor...',

    // Error Dialog
    err_dialog_title: 'BAĞLANTI HATASI RAPORU',
    err_dialog_desc: 'Masa ile WebRTC bağlantısı kurulamadı. Aşağıdaki hata raporunu inceleyebilirsiniz:',
    err_dialog_close: 'TAMAM / TEKRAR DENE',
    err_copied_alert: 'Hata raporu panoya kopyalandı!',
    err_copy_failed: 'Kopyalanamadı, lütfen ekrandaki metni seçip elle kopyalayın.',

    // Gameplay Banners & Alerts
    banner_waiting_title: 'HAMLE BEKLENİYOR',
    banner_waiting_sub: 'Sıra sizde: 1-4 kart seçip masaya sürün',
    banner_game_started_title: 'OYUN BAŞLADI!',
    banner_game_started_sub: 'Masa hedefine göre kartlarınızı sürün veya blöf yapın.',
    banner_your_turn_title: 'SIRA SİZDE!',
    banner_your_turn_sub: 'Kart seçip sürün veya YALANCISIN diyerek meydan okuyun.',
    banner_other_turn_title: '{name} OYNUYOR',
    banner_other_turn_sub: 'Karar bekleniyor...',
    banner_pass_you_title: 'PAS GEÇTİNİZ',
    banner_pass_you_sub: 'Elinizde kart kalmadığı için sıranızı devrettiniz.',
    banner_pass_other_title: '{name} PAS GEÇTİ',
    banner_pass_other_sub: 'Kartı kalmadığı için sırasını devretti.',
    banner_all_exhausted_title: 'TÜM KARTLAR TÜKENDİ!',
    banner_all_exhausted_sub: 'Yeni el dağıtılıyor, yeni hedef belirleniyor...',
    banner_bluff_you_title: 'BLÖFÜN YAKALANDI!',
    banner_bluff_you_sub: 'Masaya hedef olmayan kart sürdün! Namlu kafana çevriliyor!',
    banner_bluff_other_title: '{name} BLÖF YAPTI!',
    banner_bluff_other_sub: 'Yalanı ortaya çıktı! {name} kafasına sıkacak!',
    banner_truth_you_title: 'HATALI İDDİA!',
    banner_truth_you_sub: '{name} doğru söylüyordu! Haksız suçlama nedeniyle namlu sana çevriliyor!',
    banner_truth_other_title: '{challenger} YANILDI!',
    banner_truth_other_sub: '{accused} doğru söylüyordu! {challenger} cezalandırılacak!',
    banner_about_to_shoot_title: '{name} KAFASINA SIKMAK ÜZERE!',
    banner_about_to_shoot_sub: 'Tetiği çekiyor...',
    banner_bang_you_dead_title: 'GÜM! KAFANDAN VURULDUN!',
    banner_bang_you_dead_sub: 'Masaya veda ettin! Tüm canların tükendi.',
    banner_bang_you_hit_title: 'GÜM! VURULDUN!',
    banner_bang_you_hit_sub: '1 can kaybettin! Kalan canın: {lives}',
    banner_bang_other_dead_title: 'GÜM! KAFASINDAN VURULDU!',
    banner_bang_other_dead_sub: '{name} masaya veda etti!',
    banner_bang_other_hit_title: 'GÜM! VURULDU!',
    banner_bang_other_hit_sub: '{name} 1 can kaybetti! Kalan canı: {lives}',
    banner_click_you_title: 'KLİK! BOŞ ÇIKTI!',
    banner_click_you_sub: 'Şanslısın! Hazne boştu ve HAYATTA KALDIN!',
    banner_click_you_token_title: 'KLİK! BOŞ ÇIKTI! (+1 SAFE TOKEN)',
    banner_click_you_token_sub: 'Hayatta kaldın ve 1 Safe Token kazandın!',
    banner_click_other_title: 'KLİK! BOŞ ÇIKTI!',
    banner_click_other_sub: '{name} kafasına sıktı ve hayatta kaldı!',
    banner_shield_you_title: 'KALE SAYESİNDE KURTULDUN!',
    banner_shield_you_sub: 'Koz kalkanı ölümcül mermiyi savuşturdu!',
    banner_shield_other_title: '{name} KALE İLE KURTULDU!',
    banner_shield_other_sub: 'Koz kalkanı ölümcül kurşunu savuşturdu!',
    banner_champion_title: 'ŞAMPİYON!',
    banner_champion_sub: '{name} MASADAKİ HERKESİ ELETEREK KAZANDI!',
    banner_burn_title: 'KART YAKILDI!',
    banner_burn_sub: '1 kartınızı gizlice desteden yok ettiniz.',
    banner_retract_title: 'KARTLAR GERİ ÇEKİLDİ!',
    banner_retract_sub: 'Son attığınız kartlar elinize döndü.',
    banner_koz_shield_title: 'KALE AKTİF EDİLDİ!',
    banner_koz_shield_sub: 'Rulet riskini yarıya düşüren savunma kalkanı devreye girdi.',
    banner_koz_pressure_title: 'BASKILAMA AKTİF EDİLDİ!',
    banner_koz_pressure_sub: 'Sıradaki oyuncu en az 2 kart oynamak zorunda bırakıldı.',
    banner_token_used_title: 'SAFE TOKEN KULLANILDI!',
    banner_token_used_sub: 'Haznedeki kurşun 1 ileri kaydırıldı!',
    banner_staging_solo_title: 'MASA HAZIRLIĞI',
    banner_staging_solo_sub: 'Botlarla oynanacak. Hazır olduğunuzda oyunu başlatın.',
    banner_staging_return_sub: 'Masa sahibi yeni oyunu başlatmaya hazır.',
    banner_reconnecting_title: 'BAĞLANTI KOPTU',
    banner_reconnected_title: 'BAĞLANTI KURULDU',
    banner_player_joined_title: 'OYUNCU BAĞLANDI',
    banner_temp_disconnect_title: 'GEÇİCİ KOPMA',
    banner_bot_takeover_title: 'BOT DEVRALDI',
    banner_reconnecting_room: 'YENİDEN BAĞLANILIYOR...',
    banner_loading_room: 'Oda #{code} yükleniyor',
    alert_max_4_cards: 'En fazla 4 kart seçebilirsiniz!',
  },

  en: {
    // Top HUD & Controls
    title_fullscreen: 'Fullscreen (F11)',
    title_audio: 'Toggle Sound',
    title_settings: 'Settings & CRT',
    title_lang: 'Switch Language (TR / EN)',

    // Seats & Cards
    you_tag: '(YOU)',
    seat_ready: 'Ready',
    seat_eliminated: 'ELIMINATED',
    seat_cards: '{count} Cards',
    seat_host_default: 'Host',
    seat_player_default: 'Player',
    seat_you_default: 'You',

    // Dashboard Panels
    dash_target_label: 'TARGET RANK',
    dash_target_hint: 'Play target rank or Jokers',
    dash_roulette_label: 'RUSSIAN ROULETTE',
    dash_chamber_sub: '{bullets} live round(s) in {remaining} chambers',
    rank_aces: 'ACES (A)',
    rank_kings: 'KINGS (K)',
    rank_queens: 'QUEENS (Q)',

    // Action Dock
    btn_play_cards: 'PLAY CARDS',
    btn_pass_empty: 'PASS (No Cards)',
    btn_call_liar: 'LIAR!',
    gambit_burn_label: 'BURN',
    gambit_burn_title: 'Secretly discard 1 selected card (once per game)',
    gambit_retract_label: 'RETRACT',
    gambit_retract_title: 'Take back your last played cards (once per round)',
    gambit_shield_label: 'SHIELD',
    gambit_shield_title: 'Spend Joker for SHIELD: halve roulette risk',
    gambit_pressure_label: 'PRESSURE',
    gambit_pressure_title: 'Spend Joker for PRESSURE: force next player to play 2+ cards',
    gambit_token_title: 'Safe Token: earned by surviving a roulette pull',

    // Bid Phase
    bid_header: 'BID PHASE: CHOOSE THE ROUND TARGET',
    bid_aces: 'ACES',
    bid_kings: 'KINGS',
    bid_queens: 'QUEENS',
    bid_pass: 'PASS',
    bid_waiting: 'Waiting for next player...',
    bid_your_turn: 'Pick a target rank or PASS.',
    bid_other_turn: '{name} is bidding...',

    // Security Gate
    sec_title: 'PRIVATE TABLE ACCESS',
    sec_desc: 'This table requires an access passcode. Enter it below to continue.',
    sec_placeholder: 'PASSCODE...',
    sec_submit: 'UNLOCK TABLE',
    sec_error: 'WRONG PASSCODE! ACCESS DENIED.',
    sec_hint: 'You can change or disable the passcode in Settings or via .env.',

    // Lobby Modal
    lobby_title: 'TABLE LOBBY',
    lobby_saved_found: 'PREVIOUS ROOM FOUND:',
    lobby_saved_host_tag: 'YOUR PREVIOUS ROOM',
    lobby_saved_guest_tag: 'GUEST',
    lobby_resume_host: 'REOPEN MY ROOM (#{code})',
    lobby_resume_guest: 'REJOIN ROOM (#{code})',
    lobby_forget_room: 'FORGET ROOM',
    lobby_connecting_default: 'Connecting to room...',
    lobby_err_title: 'CONNECTION ERROR REPORT',
    lobby_err_close: 'CLOSE',
    lobby_err_copy: 'COPY ERROR',
    lobby_name_placeholder: 'YOUR NAME (e.g. Player)',
    lobby_code_placeholder: 'ROOM CODE (e.g. 7824)',
    lobby_btn_join: 'JOIN',
    lobby_lives_label: 'STARTING LIVES (ROULETTE):',
    lobby_lives_2: '●● 2 LIVES (STANDARD)',
    lobby_lives_1: '● 1 LIFE (SUDDEN DEATH)',
    lobby_lives_val: '{count} LIVES',
    lobby_bullets_label: 'LIVE BULLETS IN CYLINDER:',
    lobby_bullets_val: '{count} / 6 BULLETS ({percent}%)',
    lobby_btn_create: 'CREATE MULTIPLAYER ROOM',
    lobby_btn_solo: 'PLAY SOLO VS BOTS',
    lobby_invite_detected: 'Invite link detected: Room #{code}',
    lobby_invite_prompt: 'Invite link: Room #{code}. Press JOIN to enter!',
    lobby_old_host_hint: 'Enter a room code and press JOIN to connect to another table.',
    lobby_session_forgotten: 'Previous session cleared. Ready for a fresh match.',
    lobby_creating_room: 'Creating room and connecting to signaling server...',
    lobby_joining_room: '[1/3] Looking up room #{code}...',
    lobby_code_required_title: 'ROOM CODE REQUIRED',
    lobby_code_required_msg: 'Please enter the 4-digit room code you want to join (e.g. 7824).',
    lobby_create_error_title: 'ROOM CREATE ERROR',
    lobby_join_error_title: 'CONNECTION ERROR',
    lobby_reconnect_error_title: 'RECONNECT ERROR',

    // Staging Room
    staging_subtitle: 'ONLINE TABLE STAGING',
    staging_code_label: 'ROOM CODE:',
    staging_copy_code: 'COPY CODE',
    staging_copy_link: 'COPY LINK',
    staging_code_copied: 'ROOM CODE COPIED: {code}',
    staging_link_copied: 'INVITE LINK COPIED!',
    staging_syncing: 'SYNCHRONIZING TABLE STATE...',
    staging_mode_label: 'GAME MODE:',
    staging_mode_classic: 'CLASSIC',
    staging_mode_gambit: 'GAMBIT',
    staging_gambit_title: 'GAMBIT MODE — TACTICAL RULES',
    staging_gambit_r1: 'Bid Phase: Players bid to set the target rank each round',
    staging_gambit_r2: 'Burn: Secretly destroy 1 card from your hand (once per game)',
    staging_gambit_r3: 'Retract: Pull back your last played cards (once per round)',
    staging_gambit_r4: 'Trump (Joker): SHIELD (halve risk) or PRESSURE (force 2+ cards)',
    staging_gambit_r5: 'Safe Token: Survive roulette to earn a token for the next pull',
    staging_lives_label: 'STARTING LIVES:',
    staging_log_solo: 'Ready to play vs bots. Adjust rules and start when ready.',
    staging_log_online: 'Room ready! Share the code with friends or start the game.',
    staging_btn_start: 'START GAME',
    staging_btn_close_room: 'CLOSE ROOM',
    staging_guest_waiting: 'Waiting for the host to start the game...',
    staging_btn_leave: 'LEAVE ROOM',
    staging_solo_code: 'SOLO (BOTS)',
    staging_seat_num: 'SEAT #{num}',
    staging_role_host: 'HOST',
    staging_role_player: 'PLAYER',
    staging_role_bot: 'BOT AI',
    staging_role_empty: 'EMPTY',
    staging_status_ready: 'READY',
    staging_status_connected: 'CONNECTED',
    staging_status_reconnecting: 'RECONNECTING...',
    staging_empty_seat: 'Empty Seat',
    staging_waiting_player: 'Waiting for player...',
    staging_btn_add_bot: '+ ADD BOT',
    staging_btn_remove_bot: 'REMOVE BOT',
    staging_joined_toast: 'JOINED ROOM! (Seat #{seat})',
    bot_desc_gambler: 'Gambler • Aggressive',
    bot_desc_analyst: 'Analyst • Calculated',
    bot_desc_wildcard: 'Wildcard • Chaotic',
    bot_desc_default: 'Bot AI',

    // Roulette HUD
    roulette_danger_tag: 'RUSSIAN ROULETTE // LETHAL RISK',
    roulette_victim_you: 'BARREL AT YOUR TEMPLE! (YOU)',
    roulette_victim_other: '{name} FACES THE BARREL!',
    roulette_sub_you: 'Tap the trigger to fire! There may be a live round in the chamber...',
    roulette_sub_other: '{name} reaches for the trigger. Waiting for the pull...',
    roulette_risk_badge: 'RISK: {odds}',
    roulette_odds_pct: '{percent}% LETHAL CHANCE',
    roulette_cock_ready: 'HAMMER COCKED // READY TO FIRE',
    roulette_cock_waiting: 'WAITING FOR PLAYER TO PULL THE TRIGGER...',
    roulette_btn_trigger: 'PULL TRIGGER',
    roulette_btn_firing: 'FIRING...',
    roulette_btn_hint: 'TAP TO FIRE',
    roulette_token_btn: 'USE SAFE TOKEN ({count} LEFT)',
    roulette_spectator_line: 'is pulling the trigger...',
    roulette_spectator_sub: 'Hold your breath — click or bang?',

    // Settings Modal
    settings_title: 'SETTINGS',
    settings_desc: 'Configure language, CRT scanlines, optional access passcode, and custom TURN relay.',
    settings_lang_title: 'LANGUAGE / DİL',
    settings_lang_desc: 'Switch interface between English and Turkish',
    settings_crt_title: 'CRT SCANLINES',
    settings_crt_desc: 'Toggle retro CRT monitor overlay effect',
    settings_crt_on: 'ON',
    settings_crt_off: 'OFF',
    settings_pass_label: 'ACCESS PASSCODE (OPTIONAL):',
    settings_pass_placeholder: 'SET PASSCODE (EMPTY = DISABLED)...',
    settings_turn_label: 'CUSTOM TURN RELAY API URL (OPTIONAL — 4G/5G & FIREWALL):',
    settings_btn_save: 'SAVE',
    settings_btn_close: 'CLOSE',
    settings_btn_lock: 'LOCK SCREEN (SIGN OUT)',
    settings_saved_alert: 'Settings saved!',

    // Victory Modal
    victory_title: 'CHAMPION!',
    victory_subtitle: 'LAST PLAYER STANDING',
    victory_badge_you: '#{seat} CHAMPION (YOU)',
    victory_badge_other: '#{seat} CHAMPION',
    victory_winner_desc: 'Outlasted everyone at the table!',
    victory_stat_rounds: 'TOTAL ROUNDS',
    victory_stat_shots: 'SHOTS FIRED',
    victory_stat_lives: 'LIVES LEFT',
    victory_btn_rematch: 'PLAY AGAIN (RETURN TO LOBBY)',
    victory_btn_leave: 'LEAVE ROOM',
    victory_guest_waiting: 'Waiting for the host to return to staging or start again...',

    // Error Dialog
    err_dialog_title: 'CONNECTION ERROR REPORT',
    err_dialog_desc: 'WebRTC connection to the table failed. Review the diagnostic details below:',
    err_dialog_close: 'OK / TRY AGAIN',
    err_copied_alert: 'Error report copied to clipboard!',
    err_copy_failed: 'Could not copy automatically. Please select and copy the text manually.',

    // Gameplay Banners & Alerts
    banner_waiting_title: 'AWAITING PLAY',
    banner_waiting_sub: 'Your turn: select 1-4 cards and play them',
    banner_game_started_title: 'GAME STARTED!',
    banner_game_started_sub: 'Play matching cards or bluff your way through.',
    banner_your_turn_title: 'YOUR TURN!',
    banner_your_turn_sub: 'Play cards or call LIAR! on the last play.',
    banner_other_turn_title: "{name}'S TURN",
    banner_other_turn_sub: 'Waiting for decision...',
    banner_pass_you_title: 'YOU PASSED',
    banner_pass_you_sub: 'No cards left in hand — turn passed.',
    banner_pass_other_title: '{name} PASSED',
    banner_pass_other_sub: 'Passed their turn with an empty hand.',
    banner_all_exhausted_title: 'ALL HANDS EMPTY!',
    banner_all_exhausted_sub: 'Dealing a fresh round with a new target...',
    banner_bluff_you_title: 'BLUFF CAUGHT!',
    banner_bluff_you_sub: 'You played non-target cards! The barrel turns to you.',
    banner_bluff_other_title: '{name} BLUFFED!',
    banner_bluff_other_sub: 'Caught lying! {name} must pull the trigger.',
    banner_truth_you_title: 'FALSE ACCUSATION!',
    banner_truth_you_sub: '{name} told the truth! You must face the revolver.',
    banner_truth_other_title: '{challenger} WAS WRONG!',
    banner_truth_other_sub: '{accused} told the truth! {challenger} takes the shot.',
    banner_about_to_shoot_title: '{name} IS ABOUT TO FIRE!',
    banner_about_to_shoot_sub: 'Pulling the trigger...',
    banner_bang_you_dead_title: 'BANG! ELIMINATED!',
    banner_bang_you_dead_sub: 'You are out of lives and out of the match.',
    banner_bang_you_hit_title: 'BANG! YOU WERE HIT!',
    banner_bang_you_hit_sub: 'Lost 1 life! Lives remaining: {lives}',
    banner_bang_other_dead_title: 'BANG! ELIMINATED!',
    banner_bang_other_dead_sub: '{name} is out of the match!',
    banner_bang_other_hit_title: 'BANG! HIT!',
    banner_bang_other_hit_sub: '{name} lost 1 life! Lives remaining: {lives}',
    banner_click_you_title: 'CLICK! EMPTY CHAMBER!',
    banner_click_you_sub: 'Lucky pull — you survived!',
    banner_click_you_token_title: 'CLICK! EMPTY! (+1 SAFE TOKEN)',
    banner_click_you_token_sub: 'You survived and earned 1 Safe Token!',
    banner_click_other_title: 'CLICK! EMPTY CHAMBER!',
    banner_click_other_sub: '{name} pulled the trigger and survived!',
    banner_shield_you_title: 'SAVED BY SHIELD!',
    banner_shield_you_sub: 'Your Joker shield deflected the live round!',
    banner_shield_other_title: '{name} SAVED BY SHIELD!',
    banner_shield_other_sub: 'Their Joker shield deflected the live round!',
    banner_champion_title: 'CHAMPION!',
    banner_champion_sub: '{name} ELIMINATED EVERYONE AT THE TABLE!',
    banner_burn_title: 'CARD BURNED!',
    banner_burn_sub: 'Secretly removed 1 card from your hand.',
    banner_retract_title: 'CARDS RETRACTED!',
    banner_retract_sub: 'Your last played cards returned to your hand.',
    banner_koz_shield_title: 'SHIELD ACTIVATED!',
    banner_koz_shield_sub: 'Roulette risk halved for the next trigger pull.',
    banner_koz_pressure_title: 'PRESSURE ACTIVATED!',
    banner_koz_pressure_sub: 'Next player is forced to play at least 2 cards.',
    banner_token_used_title: 'SAFE TOKEN USED!',
    banner_token_used_sub: 'Shifted the live round out of the current chamber!',
    banner_staging_solo_title: 'TABLE SETUP',
    banner_staging_solo_sub: 'Solo match vs bots. Start whenever you are ready.',
    banner_staging_return_sub: 'Host is setting up the next match.',
    banner_reconnecting_title: 'DISCONNECTED',
    banner_reconnected_title: 'RECONNECTED',
    banner_player_joined_title: 'PLAYER JOINED',
    banner_temp_disconnect_title: 'TEMPORARY DROP',
    banner_bot_takeover_title: 'BOT TOOK OVER',
    banner_reconnecting_room: 'RECONNECTING...',
    banner_loading_room: 'Loading room #{code}',
    alert_max_4_cards: 'You can select at most 4 cards!',
  },
};

function detectInitialLang() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'tr' || saved === 'en') return saved;
    }
  } catch (e) {}

  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      return navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
    }
  } catch (e) {}

  return 'en';
}

let currentLang = detectInitialLang();
const listeners = new Set();

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  const normalized = lang === 'tr' ? 'tr' : 'en';
  currentLang = normalized;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, normalized);
    }
  } catch (e) {}

  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalized;
    applyTranslations(document);
  }

  listeners.forEach((cb) => {
    try {
      cb(normalized);
    } catch (e) {}
  });
  return normalized;
}

export function toggleLang() {
  return setLang(currentLang === 'tr' ? 'en' : 'tr');
}

export function onLangChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function t(key, params = {}) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  let text = dict[key] !== undefined ? dict[key] : (TRANSLATIONS.en[key] !== undefined ? TRANSLATIONS.en[key] : key);
  if (params && typeof params === 'object') {
    Object.keys(params).forEach((k) => {
      text = text.replaceAll(`{${k}}`, String(params[k]));
    });
  }
  return text;
}

export function applyTranslations(root = typeof document !== 'undefined' ? document : null) {
  if (!root) return;

  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });

  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', t(key));
  });

  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.setAttribute('title', t(key));
  });

  // Update all language toggle button labels
  const label = currentLang.toUpperCase();
  root.querySelectorAll('[data-lang-indicator]').forEach((el) => {
    el.textContent = label;
  });
}
