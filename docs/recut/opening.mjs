import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const run=(tool,...args)=>execFileSync(tool,args.flat(4).map(String),{stdio:'inherit'})
const font=process.env.TITLE_FONT || '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf'
fs.mkdirSync('tmp', {recursive:true})
const cues=[[0,'This is Bram.'],[1.53,'Bram has one rule:'],[3.58,'no AI gets the keys to our systems.'],[6.53,"And he's right."],[8.06,"Trouble is, an AI that can't run anything"],[11.06,"can't check its own work either."],[13.5,'So we built it a workshop with a fence around it.'],[16.73,'It can do the work in there.'],[18.43,"It can't climb out."]]
let overlays=[],args=[],clips=[]
function stamp(t){return new Date(t*1000).toISOString().slice(11,23).replace('.',',')}
const end=20.5
cues.forEach(([t,s],i)=>{
 let next=cues[i+1]?.[0]??end
 let cap='tmp/cap'+i+'.png'
 run('magick','-background','#040c1af7','-fill','#ffffff','-font',font,'-pointsize',52,'label:'+s,'-bordercolor','#040c1af7','-border','32x12',cap)
 args.push('-i',cap)
 overlays.push('[v'+i+']['+(i+5)+":v]overlay=x=(W-w)/2:y=954:enable='gte(t,"+t+")*lt(t,"+next+")'[v"+(i+1)+']')
 clips.push((i+1)+'\n'+stamp(t)+' --> '+stamp(next)+'\n'+s+'\n')
})
fs.writeFileSync('tmp/Opening.srt',clips.join('\n'))
const chain=[
 "[0:v]format=yuv444p,split=2[duo][tight]",
 "[tight]gblur=sigma=18,eq=brightness=-0.10[dim]",
 "[duo][dim]overlay=enable='lt(t,3.48)'[bg]",
 "[1:v]scale=1120:-1,format=rgba,fade=t=out:st=3.20:d=0.27:alpha=1[bram]",
 "[bg][bram]overlay=(W-w)/2:(H-h)/2:enable='lt(t,3.48)'[host]",
 "[host]drawbox=x=974:y=78:w=941:h=928:c=0x041023@0.70:t=fill:enable='between(t,8.06,12.99)',drawbox=x=3:y=78:w=939:h=928:c=0x041023@0.70:t=fill:enable='between(t,3.48,7.9)'[pair]",
 "[pair][2:v]overlay=enable='gte(t,13.5)'[v0]",
 ...overlays,
 "[3:a]adelay=150[a1]","[4:a]adelay=13600[a2]",
 "["+(5+cues.length)+":a]atrim=duration=20.5,volume=2.3,afade=t=out:st=19.55:d=0.95[m]",
 "[a1][a2][m]amix=inputs=3:normalize=0:duration=longest,pan=stereo|c0=c0|c1=c0,loudnorm=I=-14:TP=-1.8:LRA=8,aresample=48000[a]"
]
run('ffmpeg','-loglevel','error','-y',...['tradeoff-panel','lower-third-bram','title-card'].map(n=>['-framerate','60','-loop','1','-t',end,'-i','docs/assets/'+n+'.png']),'-i','docs/recut/voice/matilda-1.mp3','-i','docs/recut/voice/matilda-2.mp3',args,'-i','docs/recut/Score.flac','-filter_complex',chain.join(';'),'-map','[v9]','-map','[a]','-t',end,'-c:v','libx264','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart','tmp/Opening.mp4')
