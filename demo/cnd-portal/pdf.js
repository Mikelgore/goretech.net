async function makePDF(d,v){
const {PDFDocument,StandardFonts,rgb,PDFName,PDFString}=PDFLib,doc=await PDFDocument.create(),normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold),blue=rgb(.08,.32,.7),ink=rgb(.08,.16,.26),gray=rgb(.3,.38,.48)
const final=v.status==='Approved',status=final?'FOR SIGNATURE':v.status.toUpperCase()
doc.setTitle(d.id+' | '+v.title+' | Rev '+v.n)
let page,y
function put(s,x,top,size=11,font=normal,color=ink){page.drawText(s,{x,y:792-top,size,font,color})}
function rule(top){page.drawLine({start:{x:48,y:792-top},end:{x:564,y:792-top},thickness:.7,color:rgb(.78,.83,.91)})}
function next(){page=doc.addPage([612,792]);put('CND    /    DOCUMENTATION PORTAL',48,42,10,bold,blue);put(status,415,42,10,bold,blue);rule(55);y=85}
function room(n){if(y+n>724)next()}
function para(value,size=11,font=normal,color=ink,gap=7){
for(let line of value.replace(/\r/g,'').replace(/\t/g,'    ').split('\n')){
let s=''
for(let w of line.split(/(\s+)/)){
if(font.widthOfTextAtSize(s+w,size)>514){room(size+4);put(s,48,y,size,font,color);y+=size+5;s=''}
for(let ch of w){if(font.widthOfTextAtSize(s+ch,size)>514){room(size+4);put(s,48,y,size,font,color);y+=size+5;s=''}s+=ch}}
room(size+4);put(s,48,y,size,font,color);y+=size+5}
y+=gap}
next();para(v.title,21,bold);para(d.id+'   /   Revision '+v.n+'   /   '+v.date+'   /   '+v.source,10,bold,gray);para('Owner: '+v.owner,11,normal,gray)
if(d.sample)para('SAMPLE   /   For demonstration only',10,bold,blue)
y+=8;para(v.section,14,bold,blue);para(v.body,12)
if(v.refs?.length){room(78);y+=10;para('References',15,bold,blue);v.refs.forEach((r,i)=>{room(60);para('['+(i+1)+']  '+r.title,11,bold,ink,2);para(r.type+'  /  '+r.loc,10,normal,gray,2);if(r.url)para(r.url,8.5,normal,blue,5);y+=5})}
if(final){
room(117);y+=17;para('Leadership approval',13,bold,blue,0);put('Digital signature',48,y+2,10,normal,gray);y+=13
page.drawRectangle({x:48,y:792-y-58,width:330,height:58,borderColor:gray,borderWidth:.7})
const field=doc.context.obj({Type:'Annot',Subtype:'Widget',FT:'Sig',T:PDFString.of('Leadership approval'),F:4,Rect:[48,792-y-58,378,792-y],P:page.ref})
let ref=doc.context.register(field);page.node.addAnnot(ref)
doc.catalog.set(PDFName.of('AcroForm'),doc.context.obj({Fields:[ref],SigFlags:3}))
}
let pages=doc.getPages();pages.forEach((p,i)=>{page=p;rule(746);put(d.id+'    /    REV '+v.n+'    /    CND PILOT',48,765,9,bold,gray);put('Page '+(i+1)+' of '+pages.length,485,765,9,normal,gray)})
return doc.save({useObjectStreams:false})}
async function downloadPDF(d,v){
try{let bytes=await makePDF(d,v),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));a.download=d.id+'-Rev'+v.n+'-'+(v.status==='Approved'?'For-Signature':v.status.replaceAll(' ','-'))+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
catch(err){alert('Unable to export the PDF. '+err.message)}}
