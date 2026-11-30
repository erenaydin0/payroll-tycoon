# Payroll Tycoon P0 görsel üretim kaydı

Tarih: 30 Kasım 2026. Yöntem: yerleşik ImageGen. Atmosfer referansı: sanat rehberi v1.0 kapağındaki ofis konsepti. Yeni nesneler ayrı üretildi; konseptten parçalar kesilmedi. Orijinal çıktılar korunup proje içine kopyalandı.

## İlk set

- `public/assets/PT_ENV_Room_S1_v001.png`: 1536×1024, boş oda kabuğu, arka duvarlar, pencere, kapı, ahşap zemin.
- `public/assets/PT_FUR_Desk_Basic_NE_v001.png`: 1774×887, masa ve sabit hesap makinesi.
- `public/assets/PT_CHR_Founder_Seated_SE_v001.png`: 1774×887, oturan kurucu ve sandalye.
- `public/assets/PT_FUR_Cabinet_Plant_NE_v001.png`: 1024×1536, dolap ve üstündeki bitki.
- `public/assets/PT_PRP_PaperStack_v001.png`: 1774×887, ayrı evrak yığını.

Bütün dosyalar RGBA ve tamamen saydam pikseller içeriyor. Perspektif ve tek tek nesne kadrajı gözle incelendi. Birlikte sahnede ölçek, temas ve örtüşme kontrolü entegrasyon görevinin kabul koşuludur. İlk üretimi küçük tutmak için hesap makinesi masayla, sandalye kurucuyla, bitki dolapla aynı sprite'ta kaldı. Masa, kurucu, evrak ve oda ayrı katmanlardır. Serbest mobilya editörü bu sürümde yoktur.

## Üretim istemleri

### Oda

Create a production 2D game environment sprite for Payroll Tycoon. Input image is ONLY a style reference, not a target to copy or cut apart. Generate a NEW EMPTY ROOM SHELL, no furniture and no characters: warm honey wood plank floor on a 6 by 5 cell 2:1 isometric diamond, two rear walls (left wall with a broad window and cream blind, right wall with a closed muted navy door). Open front cutaway dollhouse. Clean cozy soft low-poly appearance painted as a crisp 2D sprite, orthographic isometric view, no perspective vanishing point. Cream/Frost Blue walls (#F3EEE5 #DAE8E7), warm wood #C99568, Navy trim #24364B and Slate Blue #486A87. Gentle upper-left daylight and short soft shadows. No desk, chair, papers, plants, cabinets, people, logos, signage or text. Preserve an EMPTY central floor so separately generated furniture can be placed there. Entire room including its floor diamond and wall tops must fit with generous transparent padding. Real RGBA transparent background outside the room, no checkered backdrop, no solid background. Single environment sprite, not a mockup or sheet. Broad landscape composition.

### Masa

Production game sprite for Payroll Tycoon. The input picture is STYLE / ISOMETRIC ANGLE REFERENCE only. Generate one isolated wooden office desk, NOT a whole room. Cozy soft low-poly 2D painted sprite, same fixed 2:1 orthographic isometric projection as reference. Large simple honey wood tabletop #C99568, deep muted slate pedestal/cabinet on one end, four simple supports. A small dark navy pocket calculator lies near one back corner of the desktop. Otherwise EMPTY desktop, no paper, no pen, no mug, no laptop, no monitor, no chair and no person. Desk has a broad readable FRONT face facing viewer, table long axis diagonal rising to the right, so a seated founder can be placed BEHIND the tabletop later. Palette Navy #24364B, Wood #C99568, Slate #486A87, Cream #F3EEE5. Upper-left soft daylight, very small soft contact shadow. Full object fits centered with generous transparent padding. Real RGBA transparent background with absolutely no solid or checkerboard backdrop. Single desk sprite only, no lettering, logo or labels.

### Kurucu

Production character sprite for Payroll Tycoon. Input is only STYLE reference. Generate ONE young adult founder sitting on ONE navy office chair, viewed from the same 2:1 isometric camera as reference. No desk, no floor, no room, no extra people. Friendly small low-poly painted 2D game character, brown tidy hair, cream short-sleeved shirt and muted teal tie, navy trousers, stylized 4.5-head proportions, understated face. He faces toward the LOWER RIGHT (SE), sitting upright and leaning a little forward with forearms extended in front at imaginary desk height as if calmly calculating paper payroll. Hands relaxed, anatomically clear. The eventual separate desk sprite will occlude lower torso/legs; leave them complete. The chair is deep slate/navy and has small simple castors. Upper-left soft daylight and short soft lower-right contact shadow. Match warm restrained palette Navy #24364B Teal #5E9FA8 Cream #F3EEE5 Slate #486A87. Entire seated figure and chair visible, no cropping, generous transparent margin. True RGBA transparent background, no colored backdrop, no text or labels. One static seated worker sprite, not a multi-pose sheet.

### Dolap

Create ONE isolated filing-cabinet game sprite for Payroll Tycoon, matching supplied style reference only. Cozy clean low-poly painted 2D orthographic isometric 2:1 camera. Compact tall muted slate-blue cabinet with three drawers and cream handles, and ONE small leafy sage-green potted plant resting on top. Navy #24364B, Slate #486A87, Cream #F3EEE5, Sage #B7C77B and restrained warm wood. Cabinet's front faces lower-left and right side visible, as it will stand near the back-right wall of an isometric office. Soft upper-left daylight, tiny soft lower-right contact shadow. Entire cabinet and plant fit with transparent margin, no floor, no room, no other props, no characters, no lettering. True transparent RGBA background, no solid or checkerboard backdrop. One usable furniture sprite.

### Evrak

Create ONE isolated small paper-stack game sprite for Payroll Tycoon. Style input is a reference only. Clean cozy low-poly 2D sprite, same orthographic 2:1 isometric camera as reference. A small neat stack of 6 cream payroll sheets with one subtle teal paperclip. On the top sheet only a few short navy line marks and a small empty square checkbox, absolutely no readable writing or numbers. Paper Cream #F3EEE5, Navy #24364B, Teal #5E9FA8. Upper-left light, very small soft shadow. Full stack visible with transparent padding. No table, no floor, no room, no pen, no hands, no other props. Real transparent RGBA background. This is a desk prop to overlay on a separately generated office desk. Single object, no sheet variants, no label, no logo.
