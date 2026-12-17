const STORAGE_KEY = "gymtrack_demo_v1";
const EXERCISES = ["Bench Press","Incline Dumbbell Press","Chest Fly","Squat","Deadlift","Overhead Press","Lat Pulldown","Seated Cable Row","Pull Up","Dips","Tricep Pushdown","Bicep Curl","Leg Press","Leg Curl","Lateral Raise","Calf Raise","Plank"];
const TEMPLATES = [
  {name:"Push Day",tag:"UPPER BODY",description:"Chest, shoulders, and triceps.",items:["Bench Press","Incline Dumbbell Press","Overhead Press","Lateral Raise","Tricep Pushdown"]},
  {name:"Pull Day",tag:"UPPER BODY",description:"Back and biceps focused session.",items:["Lat Pulldown","Seated Cable Row","Pull Up","Bicep Curl"]},
  {name:"Leg Day",tag:"LOWER BODY",description:"Build a balanced lower-body session.",items:["Squat","Leg Press","Leg Curl","Calf Raise"]}
];
let state = loadState();
let dashboardChart = null;
let progressChart = null;
let toastTimer = null;

function loadState(){
  try {
    const parsed=JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(!parsed||!Array.isArray(parsed.workouts))return {workouts:[],bodyWeights:[],customExercises:[],foodEntries:[],theme:"dark"};
    return {...parsed,bodyWeights:parsed.bodyWeights||[],customExercises:parsed.customExercises||[],foodEntries:parsed.foodEntries||[],theme:parsed.theme||"dark"};
  } catch { return {workouts:[],bodyWeights:[],customExercises:[],foodEntries:[],theme:"dark"}; }
}
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function escapeHTML(value){ return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char])); }
function formatNumber(value){ return new Intl.NumberFormat("id-ID",{maximumFractionDigits:1}).format(Number(value)||0); }
function formatDate(value, options={day:"numeric",month:"short",year:"numeric"}){ if(!value)return "—"; return new Date(value+"T12:00:00").toLocaleDateString("id-ID",options); }
function allExercises(){ return [...new Set([...EXERCISES,...state.customExercises])].sort((a,b)=>a.localeCompare(b)); }
function allEntries(){ return state.workouts.flatMap(workout => (workout.exercises||[]).map(exercise=>({...exercise,workoutId:workout.id,workoutDate:workout.date,workoutName:workout.name}))); }
function volumeFor(workout){ return (workout.exercises||[]).reduce((sum,ex)=>sum+(Number(ex.weight)||0)*(Number(ex.sets)||0)*(Number(ex.reps)||0),0); }
function totalVolume(){ return state.workouts.reduce((sum,w)=>sum+volumeFor(w),0); }
function setsFor(workout){ return (workout.exercises||[]).reduce((sum,ex)=>sum+(Number(ex.sets)||0),0); }
function getWeekStart(date=new Date()){ const day=new Date(date.getFullYear(),date.getMonth(),date.getDate()); const offset=(day.getDay()+6)%7; day.setDate(day.getDate()-offset); day.setHours(0,0,0,0); return day; }
function isThisWeek(dateString){ if(!dateString)return false; const date=new Date(dateString+"T12:00:00"); const start=getWeekStart(); const end=new Date(start); end.setDate(end.getDate()+7); return date>=start&&date<end; }
function weeklySetTotal(){ return state.workouts.filter(w=>isThisWeek(w.date)).reduce((sum,w)=>sum+setsFor(w),0); }
function showToast(message){ const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600); }
function navigate(page){ document.querySelectorAll(".page").forEach(el=>el.classList.toggle("active",el.id===`page-${page}`));document.querySelectorAll(".nav-link[data-page]").forEach(el=>el.classList.toggle("active",el.dataset.page===page));const active=document.querySelector(`.nav-link[data-page="${page}"]`);document.getElementById("pageCrumb").textContent=active?active.textContent.trim():"Overview";document.getElementById("sidebar").classList.remove("open");if(page==="progress")renderProgress();if(page==="dashboard")renderDashboard();if(page==="records")renderRecords();if(page==="history")renderHistory();if(page==="exercises")renderExerciseLibrary();if(page==="calories")renderCalories();window.scrollTo({top:0,behavior:"smooth"});}
function applyTheme(theme){state.theme=theme;document.documentElement.dataset.theme=theme;document.getElementById("themeSelect").value=theme;document.getElementById("themeToggle").textContent=theme==="dark"?"☼":"☾";saveState();}
function createExerciseRow(data={}){const row=document.createElement("div");row.className="exercise-row";const options=allExercises().map(name=>`<option value="${escapeHTML(name)}" ${data.name===name?"selected":""}>${escapeHTML(name)}</option>`).join("");row.innerHTML=`<label class="field exercise-name-field">Exercise<select class="row-name"><option value="">Choose exercise</option>${options}</select></label><label class="field">Weight (kg)<input class="row-weight" type="number" min="0" max="2000" step="0.5" placeholder="20" value="${data.weight??""}" required></label><label class="field">Sets<input class="row-sets" type="number" min="1" max="100" step="1" placeholder="3" value="${data.sets??""}" required></label><label class="field">Reps<input class="row-reps" type="number" min="1" max="1000" step="1" placeholder="12" value="${data.reps??""}" required></label><button type="button" class="remove-row" aria-label="Remove exercise">×</button>`;row.querySelector(".remove-row").addEventListener("click",()=>{row.remove();if(!document.querySelector(".exercise-row"))createExerciseRow();});document.getElementById("exerciseRows").append(row);if(data.name)row.querySelector(".row-name").value=data.name;}
function resetWorkoutForm(){document.getElementById("workoutForm").reset();document.getElementById("workoutDate").value=new Date().toISOString().slice(0,10);document.getElementById("exerciseRows").innerHTML="";createExerciseRow();}
function handleWorkoutSubmit(event){event.preventDefault();const rows=[...document.querySelectorAll(".exercise-row")];const exercises=rows.map(row=>({name:row.querySelector(".row-name").value,weight:Number(row.querySelector(".row-weight").value),sets:Number(row.querySelector(".row-sets").value),reps:Number(row.querySelector(".row-reps").value)}));if(!exercises.length||exercises.some(ex=>!ex.name||!Number.isFinite(ex.weight)||ex.sets<1||ex.reps<1)){showToast("Complete each exercise row first.");return;}const date=document.getElementById("workoutDate").value;const name=document.getElementById("workoutName").value.trim();const bodyWeight=Number(document.getElementById("bodyWeight").value);const workout={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name,date,bodyWeight:bodyWeight>0?bodyWeight:null,exercises,createdAt:new Date().toISOString()};state.workouts.push(workout);if(workout.bodyWeight)state.bodyWeights.push({date,weight:bodyWeight});saveState();resetWorkoutForm();renderAll();navigate("history");showToast("Workout saved. Nice work!");}
function renderCalories(){
  const dateInput=document.getElementById("caloriesDate");
  if(!dateInput.value)dateInput.value=new Date().toISOString().slice(0,10);
  const date=dateInput.value;
  const entries=state.foodEntries.filter(entry=>entry.date===date).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const total=entries.reduce((sum,entry)=>sum+Number(entry.calories||0),0);
  document.getElementById("caloriesDailyTotal").textContent=formatNumber(total);
  document.getElementById("caloriesEntryCount").textContent=entries.length;
  document.getElementById("caloriesDateLabel").textContent=formatDate(date);
  const groups=["Breakfast","Lunch","Dinner","Snack"];
  const list=document.getElementById("caloriesList");
  list.innerHTML=entries.length?groups.map(meal=>{
    const items=entries.filter(entry=>entry.meal===meal);
    if(!items.length)return "";
    return `<div class="calories-meal-group"><h3>${meal}</h3>${items.map(entry=>`<div class="calories-entry"><div><strong>${escapeHTML(entry.name)}</strong><small>${formatNumber(entry.calories)} kcal</small></div><button class="mini-button delete" data-delete-food="${entry.id}" aria-label="Delete ${escapeHTML(entry.name)}">×</button></div>`).join("")}</div>`;
  }).join(""):'<div class="empty-state">No food entries for this date yet.</div>';
  list.querySelectorAll("[data-delete-food]").forEach(button=>button.addEventListener("click",()=>deleteFoodEntry(button.dataset.deleteFood)));
}
function handleCaloriesSubmit(event){
  event.preventDefault();
  const name=document.getElementById("foodName").value.trim();
  const calories=Number(document.getElementById("foodCalories").value);
  const date=document.getElementById("caloriesDate").value;
  if(!name||!date||!Number.isFinite(calories)||calories<0){showToast("Complete the food entry first.");return;}
  state.foodEntries.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name,calories,meal:document.getElementById("foodMeal").value,date,createdAt:new Date().toISOString()});
  saveState();
  document.getElementById("foodName").value="";
  document.getElementById("foodCalories").value="";
  renderCalories();
  showToast("Food entry saved.");
}
function deleteFoodEntry(id){
  state.foodEntries=state.foodEntries.filter(entry=>entry.id!==id);
  saveState();
  renderCalories();
  showToast("Food entry deleted.");
}
function renderDashboard(){const workouts=[...state.workouts].sort((a,b)=>b.date.localeCompare(a.date));const entries=allEntries();const best=entries.reduce((top,ex)=>!top||ex.weight>top.weight?ex:top,null);const latestWeight=[...state.bodyWeights].sort((a,b)=>b.date.localeCompare(a.date))[0];document.getElementById("statWorkouts").textContent=workouts.length;const today=new Date().toISOString().slice(0,10);const todayCalories=state.foodEntries.filter(entry=>entry.date===today).reduce((sum,entry)=>sum+Number(entry.calories||0),0);document.getElementById("statTodayCalories").textContent=formatNumber(todayCalories);document.getElementById("statPR").textContent=best?`${formatNumber(best.weight)} kg`:"—";document.getElementById("statPRName").textContent=best?best.name:"No records yet";document.getElementById("statBody").innerHTML=latestWeight?`${formatNumber(latestWeight.weight)} <i>kg</i>`:"— <i>kg</i>";const list=document.getElementById("recentList");list.innerHTML=workouts.length?workouts.slice(0,4).map(w=>`<div class="activity-item"><div class="activity-mark">↗</div><div class="activity-info"><strong>${escapeHTML(w.name)}</strong><small>${formatDate(w.date)} · ${w.exercises.length} exercises</small></div><span class="activity-volume">${formatNumber(volumeFor(w))} kg</span></div>`).join(""):'<div class="empty-state compact">No workouts yet. Your first session is waiting.</div>';renderDashboardChart();}
function renderDashboardChart(){const canvas=document.getElementById("dashboardChart");const empty=document.getElementById("chartEmpty");const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));return d.toISOString().slice(0,10);});const data=days.map(day=>state.workouts.filter(w=>w.date===day).reduce((sum,w)=>sum+setsFor(w),0));const hasData=data.some(n=>n>0);empty.classList.toggle("visible",!hasData);if(dashboardChart)dashboardChart.destroy();if(typeof Chart==="undefined")return;dashboardChart=new Chart(canvas,{type:"bar",data:{labels:days.map(d=>formatDate(d,{day:"numeric",month:"short"})),datasets:[{label:"Sets",data,backgroundColor:"#e53935",borderRadius:6,maxBarThickness:27}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>formatNumber(ctx.raw)+" sets"}}},scales:{x:{grid:{display:false},ticks:{color:"#91a197",font:{size:10}}},y:{beginAtZero:true,grid:{color:"rgba(145,161,151,.12)"},ticks:{color:"#91a197",font:{size:10},precision:0}}}}});}
function renderHistory(){const sorted=[...state.workouts].sort((a,b)=>b.date.localeCompare(a.date));document.getElementById("historyCount").textContent=`${sorted.length} sessions`;const container=document.getElementById("historyList");container.innerHTML=sorted.length?sorted.map(w=>{const d=new Date(w.date+"T12:00:00");return `<article class="history-entry"><div class="history-date"><strong>${d.getDate()}</strong><small>${d.toLocaleDateString("en",{month:"short"})}</small></div><div class="history-main"><h3>${escapeHTML(w.name)}</h3><p>${w.exercises.map(ex=>escapeHTML(ex.name)).join(" · ")}</p></div><div class="history-metrics"><strong>${formatNumber(volumeFor(w))} kg</strong>${w.exercises.length} exercises</div><div class="entry-actions"><button class="mini-button" data-edit="${w.id}">Edit</button><button class="mini-button delete" data-delete="${w.id}">Delete</button></div></article>`}).join(""):'<div class="empty-state">No sessions recorded yet. Start with your first workout.</div>';container.querySelectorAll("[data-edit]").forEach(btn=>btn.addEventListener("click",()=>openEdit(btn.dataset.edit)));container.querySelectorAll("[data-delete]").forEach(btn=>btn.addEventListener("click",()=>deleteWorkout(btn.dataset.delete)));}
function deleteWorkout(id){if(!confirm("Delete this workout session?"))return;state.workouts=state.workouts.filter(w=>w.id!==id);saveState();renderAll();showToast("Workout deleted.");}
function openEdit(id){const w=state.workouts.find(item=>item.id===id);if(!w)return;document.getElementById("editId").value=id;document.getElementById("editName").value=w.name;document.getElementById("editDate").value=w.date;document.getElementById("editExercises").innerHTML=w.exercises.map(ex=>`<div class="edit-exercise">${escapeHTML(ex.name)} · ${formatNumber(ex.weight)} kg × ${ex.sets} sets × ${ex.reps} reps</div>`).join("");document.getElementById("editModal").showModal();}
function saveEdit(event){event.preventDefault();const w=state.workouts.find(item=>item.id===document.getElementById("editId").value);if(!w)return;const oldDate=w.date;const oldWeight=w.bodyWeight;w.name=document.getElementById("editName").value.trim();w.date=document.getElementById("editDate").value;if(oldWeight){state.bodyWeights=state.bodyWeights.filter(item=>!(item.date===oldDate&&item.weight===oldWeight));state.bodyWeights.push({date:w.date,weight:oldWeight});}saveState();document.getElementById("editModal").close();renderAll();showToast("Workout details updated.");}
function renderProgress(){document.getElementById("progressWeeklySets").textContent=formatNumber(weeklySetTotal());document.getElementById("progressWorkoutCount").textContent=state.workouts.length;document.getElementById("exerciseCount").textContent=allEntries().length;const names=[...new Set(allEntries().map(ex=>ex.name))].sort();const select=document.getElementById("progressExercise");const previous=select.value;select.innerHTML=names.length?names.map(n=>`<option value="${escapeHTML(n)}">${escapeHTML(n)}</option>`).join(""):'<option value="">No exercises yet</option>';if(names.includes(previous))select.value=previous;renderProgressChart();const weights=[...state.bodyWeights].sort((a,b)=>b.date.localeCompare(a.date));document.getElementById("bodyWeightCurrent").innerHTML=weights.length?`${formatNumber(weights[0].weight)} <span>kg</span>`:'— <span>kg</span>';document.getElementById("bodyWeightHistory").innerHTML=weights.length?weights.slice(0,5).map(w=>`<div class="body-history-row"><span>${formatDate(w.date)}</span><span>${formatNumber(w.weight)} kg</span></div>`).join(""):'<div class="empty-state compact">No body weight entries yet.</div>';}
function renderProgressChart(){const name=document.getElementById("progressExercise").value;const entries=allEntries().filter(ex=>ex.name===name).sort((a,b)=>a.workoutDate.localeCompare(b.workoutDate));const empty=document.getElementById("progressEmpty");empty.classList.toggle("visible",entries.length<1);if(progressChart)progressChart.destroy();if(typeof Chart==="undefined")return;progressChart=new Chart(document.getElementById("progressChart"),{type:"line",data:{labels:entries.map(ex=>formatDate(ex.workoutDate)),datasets:[{label:"Best load",data:entries.map(ex=>ex.weight),borderColor:"#b7f36b",backgroundColor:"rgba(183,243,107,.12)",fill:true,tension:.3,pointRadius:4}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{color:"#91a197"}},y:{beginAtZero:true,grid:{color:"rgba(145,161,151,.12)"},ticks:{color:"#91a197",callback:value=>value+" kg"}}}}});}
function renderRecords(){const records=new Map();allEntries().forEach(ex=>{const current=records.get(ex.name);if(!current||ex.weight>current.weight)records.set(ex.name,ex);});const grid=document.getElementById("recordsGrid");grid.innerHTML=records.size?[...records.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([name,ex])=>`<article class="record-card"><div class="record-icon">♜</div><h3>${escapeHTML(name)}</h3><div class="record-value">${formatNumber(ex.weight)} kg</div><p>${ex.sets} sets × ${ex.reps} reps · ${formatDate(ex.workoutDate)}</p></article>`).join(""):'<div class="panel empty-state">Your personal records will show up here after you log workouts.</div>';}
function renderExerciseLibrary(){const query=(document.getElementById("exerciseSearch").value||"").toLowerCase();const list=allExercises().filter(name=>name.toLowerCase().includes(query));document.getElementById("exerciseLibraryCount").textContent=`${list.length} exercises`;document.getElementById("exerciseLibrary").innerHTML=list.map(name=>`<div class="library-item"><span>${escapeHTML(name)}</span>${state.customExercises.includes(name)?`<button data-remove-exercise="${escapeHTML(name)}" aria-label="Remove ${escapeHTML(name)}">×</button>`:"<span class='muted'>•</span>"}</div>`).join("");document.querySelectorAll("[data-remove-exercise]").forEach(btn=>btn.addEventListener("click",()=>{state.customExercises=state.customExercises.filter(n=>n!==btn.dataset.removeExercise);saveState();renderExerciseLibrary();}));}
function addCustomExercise(){const name=prompt("Enter an exercise name:");if(!name||!name.trim())return;const clean=name.trim();if(allExercises().some(n=>n.toLowerCase()===clean.toLowerCase())){showToast("That exercise is already in the library.");return;}state.customExercises.push(clean);saveState();renderExerciseLibrary();showToast("Exercise added to library.");}
function renderTemplates(){document.getElementById("templateGrid").innerHTML=TEMPLATES.map((t,i)=>`<article class="template-card"><span class="template-tag">${t.tag}</span><h2>${t.name}</h2><p>${t.description}</p><div class="template-exercises">${t.items.map(item=>`<span>＋ ${item}</span>`).join("")}</div><button class="secondary-button" data-template="${i}">Use template →</button></article>`).join("");document.querySelectorAll("[data-template]").forEach(btn=>btn.addEventListener("click",()=>useTemplate(Number(btn.dataset.template))));}
function useTemplate(index){const template=TEMPLATES[index];if(!template)return;navigate("workout");document.getElementById("workoutName").value=template.name;document.getElementById("exerciseRows").innerHTML="";template.items.forEach(name=>createExerciseRow({name}));}
function renderAll(){renderDashboard();renderHistory();renderProgress();renderRecords();renderExerciseLibrary();renderTemplates();}
function exportData(){const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="gymtrack-backup.json";a.click();URL.revokeObjectURL(url);showToast("Backup exported.");}
function clearData(){if(!confirm("This clears all GymTrack demo data saved in this browser. Continue?"))return;state={workouts:[],bodyWeights:[],customExercises:[],foodEntries:[],theme:state.theme||"dark"};saveState();renderAll();showToast("Demo data cleared.");}

document.addEventListener("DOMContentLoaded",()=>{
  document.getElementById("todayLabel").textContent=new Date().toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
  applyTheme(state.theme||"dark");
  document.getElementById("workoutDate").value=new Date().toISOString().slice(0,10);
  createExerciseRow();renderAll();renderTemplates();
  document.querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>navigate(btn.dataset.page)));
  document.querySelectorAll("[data-go]").forEach(btn=>btn.addEventListener("click",()=>navigate(btn.dataset.go)));
  document.getElementById("workoutForm").addEventListener("submit",handleWorkoutSubmit);
  document.getElementById("caloriesForm").addEventListener("submit",handleCaloriesSubmit);
  document.getElementById("caloriesDate").value=new Date().toISOString().slice(0,10);
  document.getElementById("caloriesDate").addEventListener("change",renderCalories);
  document.getElementById("addExercise").addEventListener("click",()=>createExerciseRow());
  document.getElementById("progressExercise").addEventListener("change",renderProgressChart);
  document.getElementById("exerciseSearch").addEventListener("input",renderExerciseLibrary);
  document.getElementById("addCustomExercise").addEventListener("click",addCustomExercise);
  document.getElementById("themeToggle").addEventListener("click",()=>applyTheme(state.theme==="dark"?"light":"dark"));
  document.getElementById("themeSelect").addEventListener("change",event=>applyTheme(event.target.value));
  document.getElementById("exportData").addEventListener("click",exportData);
  document.getElementById("clearData").addEventListener("click",clearData);
  document.getElementById("editForm").addEventListener("submit",saveEdit);
  document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
});

// Shared chart period and richer workout editing
let caloriesChart = null;
let chartPeriod = "week";

function periodBuckets(period){
  const now=new Date();
  const buckets=[];
  if(period==="year"){
    for(let i=11;i>=0;i--){
      const d=new Date(now.getFullYear(),now.getMonth()-i,1);
      buckets.push({key:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`,label:d.toLocaleDateString("id-ID",{month:"short",year:"2-digit"})});
    }
  } else {
    const count=period==="month"?30:7;
    for(let i=count-1;i>=0;i--){
      const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i);
      const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      buckets.push({key,label:d.toLocaleDateString("id-ID",{day:"numeric",month:period==="week"?"short":"numeric"})});
    }
  }
  return buckets;
}
function dateBucket(date,period){
  if(!date)return "";
  return period==="year"?date.slice(0,7):date;
}
function updatePeriodButtons(){
  document.querySelectorAll("[data-period]").forEach(button=>button.classList.toggle("active",button.dataset.period===chartPeriod));
}
function refreshPeriodCharts(){
  updatePeriodButtons();
  renderDashboardChart();
  renderProgressChart();
  renderCaloriesChart();
  renderExerciseSetBreakdown();
}
function renderDashboardChart(){
  const canvas=document.getElementById("dashboardChart");
  const empty=document.getElementById("chartEmpty");
  if(!canvas||!empty)return;
  const buckets=periodBuckets(chartPeriod);
  const values=buckets.map(bucket=>state.workouts.filter(w=>dateBucket(w.date,chartPeriod)===bucket.key).reduce((sum,w)=>sum+setsFor(w),0));
  empty.classList.toggle("visible",!values.some(value=>value>0));
  if(dashboardChart)dashboardChart.destroy();
  if(typeof Chart==="undefined")return;
  dashboardChart=new Chart(canvas,{type:"bar",data:{labels:buckets.map(b=>b.label),datasets:[{label:"Sets",data:values,backgroundColor:"#e53935",borderRadius:6,maxBarThickness:27}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>formatNumber(ctx.raw)+" sets"}}},scales:{x:{grid:{display:false},ticks:{color:"#91a197",font:{size:10},maxRotation:0,autoSkip:true}},y:{beginAtZero:true,grid:{color:"rgba(145,161,151,.12)"},ticks:{color:"#91a197",font:{size:10},precision:0}}}}});
}
function renderProgress(){
  document.getElementById("progressWeeklySets").textContent=formatNumber(weeklySetTotal());
  document.getElementById("progressWorkoutCount").textContent=state.workouts.length;
  document.getElementById("exerciseCount").textContent=allEntries().length;
  const names=[...new Set(allEntries().map(ex=>ex.name))].sort();
  const select=document.getElementById("progressExercise");
  const previous=select.value;
  select.innerHTML=names.length?names.map(n=>`<option value="${escapeHTML(n)}">${escapeHTML(n)}</option>`).join(""):'<option value="">No exercises yet</option>';
  if(names.includes(previous))select.value=previous;
  renderProgressChart();
  renderExerciseSetBreakdown();
  const weights=[...state.bodyWeights].sort((a,b)=>b.date.localeCompare(a.date));
  document.getElementById("bodyWeightCurrent").innerHTML=weights.length?`${formatNumber(weights[0].weight)} <span>kg</span>`:'— <span>kg</span>';
  document.getElementById("bodyWeightHistory").innerHTML=weights.length?weights.slice(0,5).map(w=>`<div class="body-history-row"><span>${formatDate(w.date)}</span><span>${formatNumber(w.weight)} kg</span></div>`).join(""):'<div class="empty-state compact">No body weight entries yet.</div>';
}
function renderProgressChart(){
  const name=document.getElementById("progressExercise").value;
  const entries=allEntries().filter(ex=>ex.name===name);
  const buckets=periodBuckets(chartPeriod);
  const values=buckets.map(bucket=>{
    const matches=entries.filter(ex=>dateBucket(ex.workoutDate,chartPeriod)===bucket.key);
    return matches.length?Math.max(...matches.map(ex=>Number(ex.weight)||0)):null;
  });
  const empty=document.getElementById("progressEmpty");
  empty.classList.toggle("visible",!entries.length);
  if(progressChart)progressChart.destroy();
  if(typeof Chart==="undefined")return;
  progressChart=new Chart(document.getElementById("progressChart"),{type:"line",data:{labels:buckets.map(b=>b.label),datasets:[{label:"Best load",data:values,borderColor:"#e53935",backgroundColor:"rgba(229,57,53,.12)",fill:true,tension:.3,spanGaps:true,pointRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>ctx.raw===null?"No entry":formatNumber(ctx.raw)+" kg"}}},scales:{x:{grid:{display:false},ticks:{color:"#91a197",maxRotation:0,autoSkip:true}},y:{beginAtZero:true,grid:{color:"rgba(145,161,151,.12)"},ticks:{color:"#91a197",callback:value=>value+" kg"}}}}});
}
function renderExerciseSetBreakdown(){
  const container=document.getElementById("exerciseSetBreakdown");
  if(!container)return;
  const buckets=periodBuckets(chartPeriod);
  const valid=new Set(buckets.map(b=>b.key));
  const totals=new Map();
  allEntries().forEach(entry=>{
    const key=dateBucket(entry.workoutDate,chartPeriod);
    if(valid.has(key))totals.set(entry.name,(totals.get(entry.name)||0)+(Number(entry.sets)||0));
  });
  const rows=[...totals.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  container.innerHTML=rows.length?rows.map(([name,total])=>`<div class="exercise-set-row"><span>${escapeHTML(name)}</span><strong>${formatNumber(total)} <small>sets</small></strong></div>`).join(""):'<div class="empty-state compact">No sets recorded in this period.</div>';
}
function renderCalories(){
  const dateInput=document.getElementById("caloriesDate");
  if(!dateInput.value)dateInput.value=new Date().toISOString().slice(0,10);
  const date=dateInput.value;
  const entries=state.foodEntries.filter(entry=>entry.date===date).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const total=entries.reduce((sum,entry)=>sum+Number(entry.calories||0),0);
  document.getElementById("caloriesDailyTotal").textContent=formatNumber(total);
  document.getElementById("caloriesEntryCount").textContent=entries.length;
  document.getElementById("caloriesDateLabel").textContent=formatDate(date);
  const groups=["Breakfast","Lunch","Dinner","Snack"];
  const list=document.getElementById("caloriesList");
  list.innerHTML=entries.length?groups.map(meal=>{
    const items=entries.filter(entry=>entry.meal===meal);
    if(!items.length)return "";
    return `<div class="calories-meal-group"><h3>${meal}</h3>${items.map(entry=>`<div class="calories-entry"><div><strong>${escapeHTML(entry.name)}</strong><small>${formatNumber(entry.calories)} kcal</small></div><button class="mini-button delete" data-delete-food="${entry.id}" aria-label="Delete ${escapeHTML(entry.name)}">×</button></div>`).join("")}</div>`;
  }).join(""):'<div class="empty-state">No food entries for this date yet.</div>';
  list.querySelectorAll("[data-delete-food]").forEach(button=>button.addEventListener("click",()=>deleteFoodEntry(button.dataset.deleteFood)));
  renderCaloriesChart();
}
function renderCaloriesChart(){
  const canvas=document.getElementById("caloriesChart");
  const empty=document.getElementById("caloriesChartEmpty");
  if(!canvas||!empty)return;
  const buckets=periodBuckets(chartPeriod);
  const values=buckets.map(bucket=>{
    const entries=state.foodEntries.filter(entry=>dateBucket(entry.date,chartPeriod)===bucket.key);
    if(chartPeriod==="year"){
      const byDay=new Map();
      entries.forEach(entry=>byDay.set(entry.date,(byDay.get(entry.date)||0)+Number(entry.calories||0)));
      return byDay.size?Math.round([...byDay.values()].reduce((a,b)=>a+b,0)/byDay.size):null;
    }
    return entries.length?entries.reduce((sum,entry)=>sum+Number(entry.calories||0),0):null;
  });
  empty.classList.toggle("visible",!values.some(value=>value!==null&&value>0));
  if(caloriesChart)caloriesChart.destroy();
  if(typeof Chart==="undefined")return;
  caloriesChart=new Chart(canvas,{type:"line",data:{labels:buckets.map(b=>b.label),datasets:[{label:chartPeriod==="year"?"Average kcal per logged day":"Calories recorded",data:values,borderColor:"#e53935",backgroundColor:"rgba(229,57,53,.12)",fill:true,tension:.3,spanGaps:true,pointRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>ctx.raw===null?"No entry":formatNumber(ctx.raw)+" kcal"}}},scales:{x:{grid:{display:false},ticks:{color:"#91a197",maxRotation:0,autoSkip:true}},y:{beginAtZero:true,grid:{color:"rgba(145,161,151,.12)"},ticks:{color:"#91a197",callback:value=>formatNumber(value)+" kcal"}}}}});
}
function createEditExerciseRow(data={}){
  const row=document.createElement("div");
  row.className="edit-exercise-row";
  const options=allExercises().map(name=>`<option value="${escapeHTML(name)}" ${data.name===name?"selected":""}>${escapeHTML(name)}</option>`).join("");
  row.innerHTML=`<label class="field">Exercise<select class="edit-row-name"><option value="">Choose exercise</option>${options}</select></label><label class="field">Weight (kg)<input class="edit-row-weight" type="number" min="0" max="2000" step="0.5" value="${data.weight??""}" required></label><label class="field">Sets<input class="edit-row-sets" type="number" min="1" max="100" step="1" value="${data.sets??""}" required></label><label class="field">Reps<input class="edit-row-reps" type="number" min="1" max="1000" step="1" value="${data.reps??""}" required></label><button type="button" class="remove-row edit-remove-row" aria-label="Remove exercise">×</button>`;
  row.querySelector(".edit-remove-row").addEventListener("click",()=>row.remove());
  document.getElementById("editExercises").append(row);
  if(data.name)row.querySelector(".edit-row-name").value=data.name;
}
function openEdit(id){
  const workout=state.workouts.find(item=>item.id===id);
  if(!workout)return;
  document.getElementById("editId").value=id;
  document.getElementById("editName").value=workout.name;
  document.getElementById("editDate").value=workout.date;
  const container=document.getElementById("editExercises");
  container.innerHTML="";
  (workout.exercises||[]).forEach(ex=>createEditExerciseRow(ex));
  document.getElementById("editModal").showModal();
}
function saveEdit(event){
  event.preventDefault();
  const workout=state.workouts.find(item=>item.id===document.getElementById("editId").value);
  if(!workout)return;
  const rows=[...document.querySelectorAll(".edit-exercise-row")];
  const exercises=rows.map(row=>({name:row.querySelector(".edit-row-name").value,weight:Number(row.querySelector(".edit-row-weight").value),sets:Number(row.querySelector(".edit-row-sets").value),reps:Number(row.querySelector(".edit-row-reps").value)}));
  if(!exercises.length||exercises.some(ex=>!ex.name||!Number.isFinite(ex.weight)||ex.weight<0||ex.sets<1||ex.reps<1)){
    showToast("Add at least one complete exercise row.");
    return;
  }
  const oldDate=workout.date;
  const oldWeight=workout.bodyWeight;
  workout.name=document.getElementById("editName").value.trim();
  workout.date=document.getElementById("editDate").value;
  workout.exercises=exercises;
  if(oldWeight){
    state.bodyWeights=state.bodyWeights.filter(item=>!(item.date===oldDate&&item.weight===oldWeight));
    state.bodyWeights.push({date:workout.date,weight:oldWeight});
  }
  saveState();
  document.getElementById("editModal").close();
  renderAll();
  showToast("Workout and exercises updated.");
}
document.addEventListener("click",event=>{
  const button=event.target.closest("[data-period]");
  if(!button)return;
  chartPeriod=button.dataset.period;
  refreshPeriodCharts();
});
document.addEventListener("DOMContentLoaded",()=>{
  document.getElementById("addEditExercise").addEventListener("click",()=>createEditExerciseRow());
  updatePeriodButtons();
});
