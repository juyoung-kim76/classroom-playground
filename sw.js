// 같은 웹 주소에서 열리는 모든 교실은 새로운 파일을 자동으로 확인합니다.
const CORE_CACHE='school-playground-core-v75';
const DATA_CACHE='school-playground-data-v75';
const PRECACHE=['./activities/fairy-garden.png','./activities/three.module.min.js','./activities/forest_stage.html','./activities/camera-assets/pose_landmarker_lite.task','./activities/air_draw.html','./activities/butterfly.html','./activities/aquarium.html','./activities/camera-assets/hand_landmarker.task','./activities/balloon.html','./activities/santa_studio.html','./','./index.html','./textbook.html','./activities.json','./manifest.webmanifest','./icons/app-192.png','./icons/app-512.png',
'./activities/patterns.html','./activities/christmas_camera.html','./activities/snow_playground.html','./activities/snow_playground.css','./activities/snow_playground.js','./activities/snow-playground.webp','./activities/christmas_camera.js','./activities/teacher_photo_album.js','./activities/camera-assets/winter-background.webp','./activities/camera-assets/selfie_segmenter.tflite','./activities/patterns.html?theme=stamps','./activities/stamp_palette.js','./activities/classification.html','./activities/group_pictures.html','./activities/group-pictures.webp','./activities/color_train_worksheet.html','./activities/color_train_board.html','./activities/color_train_board.html?game=room','./activities/color_train_board.html?game=wardrobe','./activities/room-sorting-scene.webp','./activities/room-sorting-objects.webp','./activities/wardrobe-sorting-scene.webp','./activities/wardrobe-sorting-objects.webp','./activities/color_train_worksheet.pdf','./activities/color-train-wooden.webp','./activities/color_train_stickers.html','./activities/color_train_stickers.pdf','./activities/room_sorting_worksheet.pdf','./activities/wardrobe_sorting_worksheet.pdf','./activities/wardrobe_sorting_stickers.pdf','./activities/room_sorting_stickers.pdf','./activities/color-train-sticker-photos.webp','./activities/pattern_worksheet.html','./activities/pattern_books.html','./activities/pattern-actions/clap.webp','./activities/pattern-actions/knee.webp','./activities/pattern-actions/stomp.webp','./activities/pattern-instruments/sogo.webp','./activities/pattern-instruments/handbell.webp','./activities/pattern-instruments/woodblock.webp','./activities/pattern_lesson.html','./activities/patterns.html?theme=train','./activities/train-animals.webp','./activities/pattern_song.html','./activities/pattern_song.html?video=animation','./activities/pattern_song.html?video=classification','./activities/sound_patterns.html','./activities/rhythm_beats.html','./activities/sound_patterns.html?demo=clap','./activities/compare.html','./activities/daynight_photo.html','./activities/daynight_illustrated.html','./activities/tangram_new.html','./activities/tangram_original.html','./activities/half_picture.html','./activities/hourglass.html','./activities/big_number_sheet.html','./activities/number_order_sheet.html','./activities/number_order_sheet.html?direction=descending','./activities/leaf_boat.html','./activities/summer_forest.html'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CORE_CACHE).then(cache=>cache.addAll(PRECACHE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim());});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 const url=new URL(event.request.url);
 if(url.pathname.endsWith('/sw.js'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(DATA_CACHE);
  // 온라인이면 새 파일 우선, 인터넷이 없어도 이전 파일을 사용
  try{const fresh=await fetch(event.request,{cache:'no-store'});
   if(fresh.ok) await cache.put(event.request,fresh.clone());
   return fresh;
  }catch(err){const old=await cache.match(event.request);
   if(old)return old;
   const core=await caches.open(CORE_CACHE);
   const oldCore=await core.match(event.request);
   if(oldCore)return oldCore;
   throw err;
  }
 })());
});
