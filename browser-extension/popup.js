const KEY='studyflow-browser-tracker'
const format=seconds=>{const mins=Math.floor((Number(seconds)||0)/60);return mins<60?mins+'m':Math.floor(mins/60)+'h '+(mins%60)+'m'}
const todayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
async function render(){
  const result=await chrome.storage.local.get(KEY)
  const store=result[KEY]||{enabled:false,daily:{}}
  const today=store.daily?.[todayKey()]||{}
  const rows=Object.entries(today).sort((a,b)=>b[1]-a[1])
  document.getElementById('total').textContent=format(rows.reduce((sum,row)=>sum+Number(row[1]||0),0))
  document.getElementById('site-count').textContent=rows.length+' sites'
  document.getElementById('status').textContent=store.enabled?'Tracking on':'Paused'
  document.getElementById('status').className='status '+(store.enabled?'on':'')
  const list=document.getElementById('site-list')
  list.replaceChildren()
  if(!rows.length){const empty=document.createElement('p');empty.className='empty';empty.textContent='No active website time recorded yet. Browse in a foreground tab and come back here.';list.append(empty)}
  rows.slice(0,8).forEach(([host,seconds])=>{const row=document.createElement('div');row.className='site-row';const name=document.createElement('span');name.textContent=host;const time=document.createElement('b');time.textContent=format(seconds);row.append(name,time);list.append(row)})
  const toggle=document.getElementById('toggle')
  toggle.textContent=store.enabled?'Pause tracking':'Resume tracking'
  toggle.className='toggle'+(store.enabled?'':' paused')
}
document.getElementById('toggle').addEventListener('click',async()=>{
  const result=await chrome.storage.local.get(KEY)
  const enabled=!(result[KEY]?.enabled === true)
  await chrome.runtime.sendMessage({type:'SET_TRACKING_ENABLED',enabled})
  render()
})
render();
