import React from "react";
import "./ancient-genealogy.css";

const NODE_W = 150;
const NODE_H = 48;

function FamilyChart({ title, subtitle, width, height, nodes, links, compact = false }) {
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]));
  return (
    <section className="ag-chart-section">
      <div className="ag-chart-heading">
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="ag-scroll" tabIndex="0" aria-label={`${title} family tree; scroll horizontally to explore`}>
        <svg className={`ag-svg ${compact ? "ag-svg-compact" : ""}`} viewBox={`0 0 ${width} ${height}`} width={width * 0.80} height={height * 0.80} role="img" aria-label={title}>
          {links.map(([from, to, type], index) => {
            const a = byId[from], b = byId[to];
            if (!a || !b) return null;
            const x1 = a.x + NODE_W / 2, y1 = a.y + NODE_H;
            const x2 = b.x + NODE_W / 2, y2 = b.y;
            const mid = y1 + Math.max(22, (y2 - y1) / 2);
            return <path key={index} d={`M ${x1} ${y1} V ${mid} H ${x2} V ${y2}`} className={type === "marriage" ? "ag-marriage-link" : "ag-parent-link"} />;
          })}
          {nodes.map((node) => (
            <g key={node.id} className={`ag-node ${node.kind || ""}`} transform={`translate(${node.x},${node.y})`}>
              <rect width={NODE_W} height={NODE_H} rx="10" />
              <text x={NODE_W / 2} y={node.sub ? 20 : 29} textAnchor="middle">{node.label}</text>
              {node.sub && <text className="ag-subtext" x={NODE_W / 2} y="36" textAnchor="middle">{node.sub}</text>}
            </g>
          ))}
        </svg>
      </div>
      <div className="ag-scroll-hint">← Scroll sideways to see the complete chart →</div>
    </section>
  );
}

const originNodes = [
  {id:"brahma",label:"BRAHMA",x:850,y:20,kind:"ag-root"},
  {id:"sway",label:"Swayambhu",x:100,y:155},{id:"atri",label:"Atri + Anasuya",x:650,y:155},{id:"daksh",label:"Daksh + Prashuti",x:1200,y:155},
  {id:"datta",label:"Dattatreya",x:430,y:290},{id:"chandra",label:"Chandra + Tara",x:650,y:290},{id:"durvasa",label:"Durvasa",x:870,y:290},
  {id:"aditi",label:"Aditi + Kashyap",x:1200,y:290},{id:"aditya",label:"Aditya",x:1200,y:425},{id:"manu",label:"Manu",x:1200,y:560},
  {id:"budha",label:"Budha + Ila",x:650,y:425},{id:"pururavas",label:"Pururavas + Urvashi",x:650,y:560},
  {id:"ayush",label:"Ayush + Prabha",x:70,y:695},{id:"amavasu",label:"Amavasu",x:240,y:695},{id:"dridhayu",label:"Dridhayu",x:410,y:695},{id:"vishvayu",label:"Vishvayu",x:580,y:695},{id:"shr",label:"Shrutayu",x:750,y:695},{id:"shatayu",label:"Shatayu",x:920,y:695},
  {id:"nahusha",label:"Nahusha + Ashokasundari",x:70,y:830},
  {id:"yati",label:"Yati + Gou",x:0,y:965},{id:"samyati",label:"Samyati",x:190,y:965},{id:"aayati",label:"Aayati",x:380,y:965},{id:"viyati",label:"Viyati / Bhab",x:570,y:965},{id:"krti",label:"Krti / Suyati",x:760,y:965},
  {id:"yayati",label:"Yayati",x:950,y:965,kind:"ag-highlight"},
  {id:"devayani",label:"Devayani",x:280,y:1100,sub:"Daughter of Shukra"},{id:"sharm",label:"Sharmishtha",x:740,y:1100,sub:"Daughter of Vrishaparvan"},
  {id:"yadu",label:"YADU",x:0,y:1240,kind:"ag-highlight",sub:"Founder of Yadava dynasty"},{id:"turvasu",label:"Turvasu",x:190,y:1240},{id:"madhavi",label:"Madhavi",x:380,y:1240},{id:"druhyu",label:"Druhyu",x:570,y:1240},{id:"anudruhu",label:"Anudruhu",x:760,y:1240},{id:"puru",label:"Puru",x:950,y:1240,kind:"ag-highlight",sub:"Puru dynasty"}
];
const originLinks = [["brahma","sway"],["brahma","atri"],["brahma","daksh"],["atri","datta"],["atri","chandra"],["atri","durvasa"],["chandra","budha"],["daksh","aditi"],["aditi","aditya"],["aditya","manu"],["manu","ila"],["budha","pururavas"],["ila","pururavas","marriage"],["pururavas","ayush"],["pururavas","amavasu"],["pururavas","dridhayu"],["pururavas","vishvayu"],["pururavas","shr"],["pururavas","shatayu"],["ayush","nahusha"],["nahusha","yati"],["nahusha","samyati"],["nahusha","aayati"],["nahusha","viyati"],["nahusha","krti"],["nahusha","yayati"],["yayati","devayani","marriage"],["yayati","sharm","marriage"],["yayati","yadu"],["yayati","turvasu"],["yayati","madhavi"],["yayati","druhyu"],["yayati","anudruhu"],["yayati","puru"]];

const yaduNodes = [
  {id:"yadu2",label:"KING YADU",x:1030,y:20,kind:"ag-highlight"},
  {id:"yaduUnion",label:"Yadu + five Naga princesses",x:1030,y:120,sub:"marriage"},
  {id:"sahasrajit",label:"Sahasrajit",x:100,y:240},{id:"kroshutu",label:"Kroshutu",x:330,y:240},{id:"nila",label:"Nila",x:560,y:240},{id:"antika",label:"Antika",x:790,y:240},{id:"laghu",label:"Laghu",x:1020,y:240},
  {id:"shatajit",label:"Shatajit",x:100,y:360},
  {id:"haihaya",label:"Haihaya",x:0,y:480},{id:"hehaya",label:"Hehaya",x:200,y:480},{id:"venuhaya",label:"Venuhaya",x:400,y:480},
  {id:"dharmanetra",label:"Dharmanetra",x:0,y:600},{id:"kunti",label:"Kunti",x:0,y:720,sub:"Not Pandava Kunti"},{id:"sahasranika",label:"Sahasranika",x:0,y:840},{id:"mahishmant",label:"Mahishmant",x:0,y:960,sub:"Founder of Mahishmati"},{id:"bhadrasena",label:"Bhadrasena",x:0,y:1080},{id:"durdama",label:"Durdama",x:0,y:1200},{id:"dhanaka",label:"Dhanaka",x:0,y:1320},{id:"kritavirya",label:"Kritavirya + Padmini",x:0,y:1440},{id:"kartavirya",label:"Sahastra Bahu Arjuna",x:0,y:1560,sub:"Kartavirya Arjuna + Manorama"},{id:"talajangh",label:"Talajangh",x:0,y:1680},{id:"krostri",label:"Kroṣṭri (Kroshtri)",x:0,y:1800},{id:"vrishni",label:"Vrishni",x:0,y:1920},{id:"madhu",label:"Madhu",x:0,y:2040,sub:"Mathura kingdom"},{id:"satvata",label:"SATVATA",x:0,y:2160,kind:"ag-highlight"}
];
const yaduLinks=[["yadu2","yaduUnion","marriage"],["yaduUnion","sahasrajit"],["yaduUnion","kroshutu"],["yaduUnion","nila"],["yaduUnion","antika"],["yaduUnion","laghu"],["sahasrajit","shatajit"],["shatajit","haihaya"],["shatajit","hehaya"],["shatajit","venuhaya"],["haihaya","dharmanetra"],["dharmanetra","kunti"],["kunti","sahasranika"],["sahasranika","mahishmant"],["mahishmant","bhadrasena"],["bhadrasena","durdama"],["durdama","dhanaka"],["dhanaka","kritavirya"],["kritavirya","kartavirya"],["kartavirya","talajangh"],["talajangh","krostri"],["krostri","vrishni"],["vrishni","madhu"],["madhu","satvata"]];

const satvataNodes = [
 {id:"sat",label:"SATVATA",x:1040,y:20,kind:"ag-highlight"},
 {id:"bhoja",label:"BHOJA BRANCH",x:80,y:170,kind:"ag-branch"},{id:"andhaka",label:"ANDHAKA BRANCH",x:900,y:170,kind:"ag-branch"},{id:"vrishniBranch",label:"VRISHNI BRANCH",x:1720,y:170,kind:"ag-branch"},
 {id:"kingAndhaka",label:"King Andhaka",x:900,y:290},
 {id:"kingBhoja",label:"King Bhoja",x:80,y:290},{id:"ahuk",label:"King Ahuk",x:80,y:390},{id:"ugrasena",label:"Ugrasena",x:0,y:500},{id:"devaka",label:"Devaka",x:520,y:500},{id:"kamsa",label:"Kamsa",x:0,y:620},{id:"sunama",label:"Sunama",x:160,y:620},{id:"nyagrodha",label:"Nyagrodha",x:320,y:620},{id:"devaki",label:"Devaki",x:520,y:620},{id:"vasudeva",label:"Vasudeva",x:700,y:620},{id:"rohini",label:"Rohini",x:880,y:620},
 {id:"devamidha",label:"King Devamidha",x:1720,y:290},{id:"shurasena",label:"Shurasena / Sura",x:1450,y:420},{id:"parjanya",label:"Parjanya",x:1900,y:420},
 {id:"pritha",label:"Pritha",x:1300,y:550,sub:"Queen Kunti"},{id:"shruta",label:"Shrutadeva + Damaghosa",x:1480,y:550},{id:"nanda",label:"Nanda + Yashoda",x:1900,y:550},
 {id:"shishupal",label:"Shishupal",x:1480,y:680},{id:"eknanga",label:"Eknanga",x:1900,y:680},
 {id:"krishna",label:"KRISHNA",x:500,y:820,kind:"ag-highlight"},{id:"balaram",label:"Balaram + Rebati",x:760,y:820},{id:"subhadra",label:"Subhadra + Arjun",x:1120,y:820},{id:"abhimanyu",label:"Abhimanyu",x:1120,y:950},{id:"nishatha",label:"Nishatha",x:580,y:950},{id:"ulmuka",label:"Ulmuka",x:760,y:950},{id:"shashirekha",label:"Shashirekha",x:940,y:950}
];
const satvataLinks=[["sat","bhoja"],["sat","andhaka"],["sat","vrishniBranch"],["andhaka","kingAndhaka"],["bhoja","kingBhoja"],["kingBhoja","ahuk"],["ahuk","ugrasena"],["ahuk","devaka"],["ugrasena","kamsa"],["ugrasena","sunama"],["ugrasena","nyagrodha"],["devaka","devaki"],["devaki","vasudeva","marriage"],["vasudeva","rohini","marriage"],["vrishniBranch","devamidha"],["devamidha","shurasena"],["devamidha","parjanya"],["shurasena","pritha"],["shurasena","shruta"],["shurasena","vasudeva"],["shruta","shishupal"],["parjanya","nanda"],["nanda","eknanga"],["devaki","krishna"],["rohini","balaram"],["vasudeva","krishna"],["vasudeva","balaram"],["vasudeva","subhadra"],["balaram","nishatha"],["balaram","ulmuka"],["balaram","shashirekha"],["subhadra","abhimanyu"]];

const queens = [
 ["Rukmani",["Pradyumna","Charudeshna","Sudeshna","Charudeha","Sucharu","Charugupta","Bhadracharu","Charuchandra","Vicharu","Charu"]],
 ["Jambavati",["Samba","Gada","Suta","Amitabha","Sumitra","Puru","Sahasrajit","Vijaya","Chitraketu","Vasuman"]],
 ["Satyabhama",["Bhanu","Subhanu","Svarbhanu","Prabhanu","Chandrabha","Brihadbhanu","Atibhanu","Shribhanu","Pratibhanu","Bhanuprabha"]],
 ["Kalindi",["Shruta","Kavi","Vrisha","Virupa","Bhadra","Shanta","Darshana","Purna","Somaka","Sahasra"]],
 ["Mitrabindha",["Vriksha","Ashva","Hamsa","Vardhana","Krita","Bhanuja","Ketu","Prabha","Ripu","Shatrujit"]],
 ["Nagnajita",["Virata","Chandra","Bhadra","Subhadra","Yajna","Dharma","Vardhana","Ugra","Bhadraju","Shanti"]],
 ["Bhadra",["Sangrama","Vira","Kshatra","Ripu","Shatru","Bala","Dama","Saha","Dhriti","Kshama"]],
 ["Lakshmana",["Ghosha","Praghosa","Agadha","Samgha","Vijaya","Pramoda","Chandra","Kanaka","Mahavira","Bhadra"]]
];

function KrishnaSons() {
 return <section className="ag-chart-section ag-sons-section">
   <div className="ag-chart-heading"><h3>Lord Krishna and the eight queen branches</h3><p>Each queen's ten sons are listed together in the same generation. These are sibling groups, not a parent-to-child list.</p></div>
   <div className="ag-krishna-root">LORD KRISHNA + EIGHT QUEENS</div>
   <div className="ag-queen-grid">{queens.map(([queen, sons])=><article className="ag-queen-card" key={queen}><h4>{queen}</h4><div className="ag-sons-grid">{sons.map((son,i)=><div key={son+i} className="ag-son"><span>{i+1}</span>{son}</div>)}</div></article>)}</div>
 </section>
}

function SurvivorLine() {
 const names=["Pradyumna","Aniruddha","Vajra (Vajranabha in the lower succession chart)"];
 return <section className="ag-chart-section ag-survivor"><div className="ag-chart-heading"><h3>Krishna's surviving-lineage</h3><p>It separately notes Vajra after the Mausala Parva. The detailed succession below is kept as a separate account, exactly as supplied.</p></div>
 <div className="ag-simple-chain">{names.map((name,i)=><React.Fragment key={name}><div className="ag-chain-node">{name}</div>{i<names.length-1&&<span className="ag-down-arrow">↓</span>}</React.Fragment>)}</div>
 <div className="ag-chart-heading ag-lower-title"><h3>Separate succession ending with Satasena</h3><p>Krishna + Rukmani → Rukmavati + Pradyumna → Rochana + Aniruddha → Vajranabha → Pratibahu → Subahu → Santasena → Satasena.</p></div>
 <div className="ag-simple-chain">{["Krishna + Rukmani","Rukmavati + Pradyumna","Rochana + Aniruddha + Usha","Vajranabha","Pratibahu","Subahu","Santasena","Satasena"].map((name,i)=><React.Fragment key={name}><div className="ag-chain-node">{name}</div>{i<7&&<span className="ag-down-arrow">↓</span>}</React.Fragment>)}</div>
 </section>
}

export default function AncientGenealogy(){
 return <section className="ancient-genealogy">
  <header className="ag-main-heading"><span>TRADITIONAL ANCESTRAL LINEAGE</span><h2>Our Ancient Family Tree</h2><p>Read each generation from left to right. Follow the connecting lines from parents to their children. Brothers and sisters are placed side by side in the same generation.</p><div className="ag-legend"><span><i className="ag-legend-parent"/> Parent → child</span><span><i className="ag-legend-marriage"/> Marriage</span><span><i className="ag-legend-sibling"/> Same-generation siblings</span></div></header>
  <FamilyChart title="1. From Brahma to Yayati's children" subtitle="The children of each person or couple are shown together in one horizontal generation row." width={1500} height={1340} nodes={originNodes} links={originLinks}/>
  <FamilyChart title="2. Yadu's lineage and the Haihaya succession" subtitle="Yadu's five listed sons are siblings. The Haihaya, Hehaya and Venuhaya branches are shown as separate branches." width={1320} height={2280} nodes={yaduNodes} links={yaduLinks} compact/>
  <FamilyChart title="3. Satvata's three branches and Krishna's family" subtitle="Bhoja, Andhaka and Vrishni are separate branches. Ugrasena's sons Kamsa, Sunama and Nyagrodha are shown side by side." width={2050} height={1160} nodes={satvataNodes} links={satvataLinks} compact/>
  <KrishnaSons/>
  <SurvivorLine/>
  <p className="ag-source-note">Names and relationships are transcribed from different sources including, MAHABHARATA, BRAHMA VAIVARTA PURANA, SRIMAD BHAGAVATA MAHAPURANA, GARGA SAMHITA etc. This diagram preserves the source rather than silently changing it. “I may not know which prince my ancestors came from, but I know they were Yādavas who lived after the epics ended - and that itself is history.”</p>
 </section>
}
