// The two vowels start about 0.3 s and 1 s into the call. Leave the lips
// together on each "m" and a short breath before the next loop.
const duration=4.464;
let period=duration;
const ramp=x=>Math.max(0,Math.min(1,x));
export function callTime(seconds){
 return seconds%period/period*duration
}
export function vowel(t){
 return .87*ramp((t-.20)/.12)*ramp((.81-t)/.14)+
    ramp((t-.90)/.12)*ramp((4.24-t)/.24)
}

// An offline, two-syllable vocal effect for checkouts without the local clip.
// A nasal hum opens into the vowel by bringing up its higher harmonics.
function sampleCall(ctx){
 const rate=ctx.sampleRate,clip=ctx.createBuffer(1,Math.round(rate*duration),rate);
 const data=clip.getChannelData(0);
 let phase=0;
 for(let i=0;i<data.length;i++){
    const t=i/rate,open=vowel(t);
    const pitch=252+28*open+15*Math.sin(3*t)+4*Math.sin(32*t)-65*ramp((t-3.55)/.65);
    phase+=2*Math.PI*pitch/rate;
    const hum=.13*Math.sin(phase)+.06*Math.sin(2*phase);
    const ah=.12*Math.sin(3*phase)+.08*Math.sin(4*phase)+.05*Math.sin(5*phase);
    data[i]=ramp(t/.10)*ramp((4.24-t)/.28)*(hum+open*ah)
 }
 return clip
}

export async function prepareCall(ctx){
 const encoded=typeof niulaiVoice==='string'?niulaiVoice:'';
 if(encoded){
    try{
       const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
       const clip=await ctx.decodeAudioData(bytes.buffer);
       period=clip.duration;
       return clip
    }catch(error){console.warn('牛来音频解码失败，改用合成音效',error.message)}
 }
 return sampleCall(ctx)
}
