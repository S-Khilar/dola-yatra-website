import { supabase } from "./lib/supabase";

import {
  AdminLogin,
  ForgotPassword,
  ResetPassword,
  AdminGate,
  AdminDashboard,
  AdminStories
} from "./admin/AdminPages";
import AdminMedia from "./admin/AdminMedia";
import AdminWinners from "./admin/AdminWinners";
import FamilyMembers from "./admin/FamilyMembers";
import FamilyTree from "./family/FamilyTree";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";

import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useParams } from "react-router-dom";
import posts from "./data/posts.json";
import "./styles.css";



// Shared public content: original Blogger archive + Supabase posts

const PostsContext = createContext([]);

function usePosts() {
  return useContext(PostsContext);
}


function PostsProvider({ children }) {
  const [databasePosts, setDatabasePosts] = useState([]);

  useEffect(() => {
    let active = true;

    async function loadPublishedPosts() {
      // Fetch published stories
      const { data: postsData, error: postsError } = await supabase
        .from("posts")
        .select("*")
        .eq("status", "published")
        .order("published_at", { ascending: false });

      if (postsError) {
        console.error("Could not load published stories:", postsError.message);
        return;
      }

      // Fetch media visible under the current Supabase permissions
      const { data: mediaData, error: mediaError } = await supabase
        .from("media")
        .select("post_id, media_type, url, alt_text, sort_order")
        .order("sort_order", { ascending: true });

      if (mediaError) {
        console.error("Could not load media:", mediaError.message);
      }

      if (!active) return;

      // Attach media to the correct story using post_id
      const formattedPosts = (postsData || []).map(post => {
        const postMedia = (mediaData || []).filter(
          media => media.post_id === post.id
        );

        return {
          id: post.id,
          title: post.title,
          slug: post.slug,
          year: post.year ? String(post.year) : "",
          language: post.language,
          contentHtml: post.content_html || "",

          images: postMedia
            .filter(media => media.media_type === "image")
            .map(media => media.url),

          videos: postMedia
            .filter(media => media.media_type === "video")
            .map(media => media.url),

          published: post.published_at,
          status: post.status
        };
      });

      setDatabasePosts(formattedPosts);
    }

    loadPublishedPosts();

    return () => {
      active = false;
    };
  }, []);

  const allPosts = useMemo(() => {
    const databaseSlugs = new Set(databasePosts.map(post => post.slug));

    return [
      ...posts.filter(post => !databaseSlugs.has(post.slug)),
      ...databasePosts
    ];
  }, [databasePosts]);

  return (
    <PostsContext.Provider value={allPosts}>
      {children}
    </PostsContext.Provider>
  );
}



function getYears(allPosts) {
  return [
    ...new Set(
      allPosts
        .map(post => String(post.year ?? "").trim())
        .filter(year => /^\d{4}$/.test(year))
    )
  ].sort((a, b) => Number(a) - Number(b));
}






const ANTHEM = "https://res.cloudinary.com/dlh1kgopl/video/upload/v1771340648/Yadav_Anthem_onb2dw.mp3";

function unique(values) { return [...new Set(values.filter(Boolean))]; }
function yearPosts(allPosts, year, language = "english") {
  return allPosts.filter(
    p => String(p.year) === String(year) && p.language === language
  );
}

function mediaFor(allPosts, year, kind) {
  return unique(
    yearPosts(allPosts, year).flatMap(p =>
      kind === "images" ? p.images || [] : p.videos || []
    )
  );
}

function titleForYear(year) {
  const titles = {
    "2018": "The Beginning",
    "2019": "Growing Together",
    "2020": "Memories Through Time",
    "2021": "A Celebration of Bonds",
    "2022": "Tradition in Every Heart",
    "2023": "Colors of Togetherness",
    "2024": "A Beautiful Chapter",
    "2025": "Forever in Our Hearts"
  };

  return titles[year] || "A Year of Togetherness";
}

function Header() {
  return <header className="site-header">
    <Link to="/" className="brand"><span className="brand-mark">✿</span><span>OUR <b>HERITAGE</b><small>|| जय यादव जय माधव ||</small></span></Link>
    
<nav>
  <NavLink to="/">Home</NavLink>
  <NavLink to="/memories">Archive</NavLink>
  <NavLink to="/gallery">Gallery</NavLink>
  <NavLink to="/videos">Videos</NavLink>
  <NavLink to="/archive">All posts</NavLink>
  <NavLink to="/anthem">Anthem</NavLink>
  <NavLink to="/winners"> Winners</NavLink>
  <NavLink to="/odia">ଓଡ଼ିଆ</NavLink>
  
</nav>

    <Link className="header-cta" to="/family-tree">Khilar Family Genealogy<span>↗</span>
    </Link>
  </header>;
}



function Footer() {
  return (
    <footer className="footer">

      {/* Developer details on the left */}
      <div className="developer-credit">
        <p className="developer-label">DEVELOPED BY</p>

        <h3>Mr. Subhasankar Khilar</h3>

        <div className="developer-socials">
          <a href="https://github.com/S-Khilar" target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href="https://www.instagram.com/subhasankarkhilar/" target="_blank" rel="noreferrer">
            Instagram
          </a>
          <a href="https://www.linkedin.com/in/subhasankar-khilar-b4888829b" target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </div>
      </div>

      {/* Original centered memory section */}
      <div className="footer-center">
        <div className="footer-flower">❀</div>
        <h2>Memories bloom forever.</h2>
        <p>One village. One family. Countless memories.</p>
      </div>

      <small className="footer-copyright">
        © 2018-(2026) Our Heritage · Preserving our roots, traditions and memories.
      </small>

    </footer>
  );
}




function PageIntro({ eyebrow, title, sub }) {
  return <section className="page-intro"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{sub && <p>{sub}</p>}<div className="intro-ornament">✦　❀　✦</div></section>;
}


function YearCards() {
  const allPosts = usePosts();

  const YEARS = getYears(allPosts);

  // Find the special introduction post without a year
  const introPost = allPosts.find(
    post => !String(post.year ?? "").trim()
  );

  return (
    <>
      {introPost && (
        <Link
          to={`/archive/${introPost.slug}`}
          className="intro-archive-card"
        >
          <div className="intro-card-content">
            <span className="intro-card-label">
              ✦ THE STORY BEHIND OUR TRADITION
            </span>

            <h2>
              The Story of <em>Dola Yatra</em>
            </h2>

            <p>
              Discover our history, culture, traditions
              and the beautiful journey of togetherness.
            </p>

            <span className="intro-card-link">
              Explore our story ↗
            </span>
          </div>

          <div className="intro-card-flower">✿</div>
        </Link>
      )}

      <div className="year-grid">
        {YEARS.map((year, i) => (
          <Link
            to={`/memories/${year}`}
            className={`year-card color-${i % 4}`}
            key={year}
          >
            <span className="year-index">
              MEMORY ARCHIVE · {String(i + 1).padStart(2, "0")}
            </span>

            <strong>{year}</strong>

            <span>{titleForYear(year)}</span>

            <i>↗</i>

            <div className="card-flower">✿</div>
          </Link>
        ))}
      </div>
    </>
  );
}


function Home() {
  const allPosts = usePosts();

  const totalPhotos = unique(
    allPosts.flatMap(p => p.images || [])
  ).length;

  const totalVideos = unique(
    allPosts.flatMap(p => p.videos || [])
  ).length;

  return <><section className="hero">
    <div className="hero-powder powder-a"/><div className="hero-powder powder-b"/><div className="hero-powder powder-c"/>
    <div className="hero-copy"><span className="eyebrow">A TRADITION THAT BRINGS US TOGETHER</span>
      <h1>Our Heritage <span>A Journey Through Our Roots &amp; Traditions</span>
      <span className="odia-family-name">ଖିଲାର ପରିବାର</span>
      </h1>
      <p>Every color tells a story. Every celebration creates a memory. Since 2018, we have been collecting the moments that make our village, our family and our tradition special.</p>
      <div className="hero-actions"><Link className="button button-primary" to="/memories">Explore the archive <b>↗</b></Link><Link className="button button-ghost" to="/gallery">View photographs</Link></div>
      <div className="hero-meta"><span>✦ EST. 2018</span><span>✦ GOPALA FAMILY</span><span>✦ ODIA TRADITION</span></div>
    </div>
    <div className="hero-art" aria-label="Decorative Dola Yatra illustration"><div className="mandala mandala-back">✺</div><div className="orb"><div className="orb-inner"><span>🌺</span><b>ରାଧେ ରାଧେ</b><small>THE SPIRIT OF DOLA</small></div></div><span className="float f1">🌼</span><span className="float f2">🪷</span><span className="float f3">🌸</span><span className="art-caption">JOY · DEVOTION · TOGETHERNESS</span><span className="hero-shloka">
  ✦ परा न विदिता भुवि गोपजात: ✦
</span></div>

    <div className="hero-bottom">SCROLL TO DISCOVER <span>↓</span></div>
  </section>
  <section className="section story-section"><div className="section-heading"><span className="eyebrow">OUR STORY</span><h2>Celebrating the spirit of <em>togetherness</em></h2></div>
    <div className="story-copy"><p>Every year, our village comes alive with the vibrant celebration of <strong>Dola Yatra</strong>, a cherished cultural festival that began in 2018. This beautiful tradition has grown into a cornerstone of our community, bringing together families, friends, and relatives in an atmosphere of joy, devotion, and togetherness.</p>
    <p>Dola Yatra is not just a festival; it’s a celebration of our heritage and shared bonds. With colorful rituals, traditional music, and heartfelt festivities, the event creates unforgettable memories that strengthen our ties with loved ones. From the laughter of children to the blessings of elders, every moment is filled with happiness and unity, as we embrace the spirit of our culture with enthusiasm and pride.</p>
    <p>For our family (Gopala), Dola Yatra holds a special place. It is a time when sisters, brothers, brother-in-law, and relatives come together, sharing laughter, stories, and the warmth of togetherness. Each year, we leave behind a treasure trove of memories—captured in heartfelt moments, joyful rituals, and vibrant festivities that we cherish forever.</p>
    <p>Join us as we honor this timeless tradition and continue to create cherished memories year after year!</p>
    <blockquote>“The main motto of this site is to keep memorable to all the memories of every year....”</blockquote></div>
  </section>
  <section className="section archive-section"><div className="section-heading"><span className="eyebrow">THE MEMORY ARCHIVE</span><h2>Every year's <em>Countless stories.</em></h2><p>Travel through the celebrations, people, photographs and moments that shaped each year.</p></div><YearCards/><div className="center"><Link className="button button-primary" to="/memories">Open complete archive ↗</Link></div></section>
  <section className="anthem-band"><div className="anthem-icon">♫</div><div><span className="eyebrow">A MELODY OF OUR TOGETHERNESS</span><h2>The Gopal Anthem</h2><p>A song for the memories we carry together.</p></div><audio controls preload="none"><source src={ANTHEM} type="audio/mpeg"/>Your browser does not support audio.</audio></section>
  <section className="section stats-section"><div className="stat"><strong>08</strong><span>YEARS OF CELEBRATION</span></div><div className="stat"><strong>{totalPhotos}+</strong><span>PHOTO REFERENCES</span></div><div className="stat"><strong>{totalVideos}+</strong><span>VIDEO REFERENCES</span></div><div className="stat"><strong>∞</strong><span>MEMORIES TO CHERISH</span></div></section>
  </>;
}
function Archive() {
  return <><PageIntro eyebrow="A TIMELINE OF TOGETHERNESS" title={<>Our memory <em>archive</em></>} sub="Choose a year and revisit the stories, celebrations and moments preserved by our family."/><section className="section compact"><YearCards/></section></>;
}
function MediaGrid({items, type}) {
  const [selected,setSelected]=useState(null);
  if (!items.length) return <div className="empty-state"><span>❀</span><h3>More memories are waiting</h3><p>No {type} were found in this export for this section.</p></div>;
  return <>
    <div className={type==="photographs"?"photo-grid":"video-grid"}>
      {items.map((src,i)=>type==="photographs"?
        <button className="photo-tile" key={src} onClick={()=>setSelected(src)}><img src={src} loading="lazy" alt={`Dola Yatra memory ${i+1}`}/><span>VIEW PHOTO ↗</span></button>:
        <div className="video-tile" key={src}><video controls preload="metadata" playsInline src={src}/><span>VIDEO MEMORY · {String(i+1).padStart(2,"0")}</span></div>
      )}
    </div>
    {selected && <div className="lightbox" onClick={()=>setSelected(null)}><button aria-label="Close" className="lightbox-close">×</button><img src={selected} alt="Selected Dola Yatra memory"/></div>}
  </>;
}
function YearPage({language="english", mode="story"}) {
  const {year} = useParams();
  const allPosts = usePosts();
  const YEARS = getYears(allPosts);

  const valid = YEARS.includes(year);

  const records = valid
    ? yearPosts(allPosts, year, language)
    : [];

  const media = valid
    ? mediaFor(allPosts, year, mode === "photos" ? "images" : "videos")
    : [];
  if(!valid) return <PageIntro eyebrow="ARCHIVE" title="Year not found" sub="Choose a year from the complete archive."/>;
  const title=language==="odia"?`${year} · ଓଡ଼ିଆ ସ୍ମୃତି`: `${year} · ${titleForYear(year)}`;
  return <><PageIntro eyebrow={language==="odia"?"ODIA MEMORY ARCHIVE":"YEAR-WISE MEMORY ARCHIVE"} title={title} sub={language==="odia"?"ଆମ ଡୋଳଯାତ୍ରାର ସ୍ମୃତି, ପରମ୍ପରା ଓ ଆନନ୍ଦ।":`Revisit the moments and stories from our ${year} Dola Yatra celebration.`}/>
    <div className="year-nav"><Link to={year==="2018"?"/memories":`/memories/${Number(year)-1}`}>← Previous year</Link><Link to="/memories">All years</Link>
  <div className="year-nav">
  {YEARS.indexOf(year) > 0 && (
    <Link to={`/memories/${YEARS[YEARS.indexOf(year) - 1]}`}>
      ← Previous year
    </Link>
  )}

  <Link to="/memories">All years</Link>

  {YEARS.indexOf(year) < YEARS.length - 1 && (
    <Link to={`/memories/${YEARS[YEARS.indexOf(year) + 1]}`}>
      Next year →
    </Link>
  )}
</div>

    
    </div>
    
    {mode==="story" ? <section className="section content-section">{records.length?records.map(p=><article className="memory-post" key={p.id}><div className="post-kicker">{p.language==="odia"?"ODIA EDITION":"FROM THE FAMILY ARCHIVE"} · {p.published?.slice(0,10)}</div><h2>{p.title}</h2><div className="imported-content" dangerouslySetInnerHTML={{__html:p.contentHtml}}/><div className="post-media-links"><Link to={`/gallery/${year}`}>View photographs ↗</Link><Link to={`/videos/${year}`}>Watch videos ↗</Link></div></article>):<div className="empty-state"><span>❀</span><h3>Story not included in this export</h3><p>The year is in the archive, but its written post was not found in the uploaded feed.</p></div>}</section> :
    <section className="section content-section"><div className="section-heading"><span className="eyebrow">{mode==="photos"?"PHOTO COLLECTION":"VIDEO COLLECTION"}</span><h2>{year} {mode==="photos"?"Photographs":"Video memories"}</h2></div><MediaGrid items={media} type={mode==="photos"?"photographs":"videos"}/></section>}
    <section className="section related"><h3>Explore another part of {year}</h3><div className="related-links"><Link to={`/memories/${year}`}>Year story</Link><Link to={`/gallery/${year}`}>Photo gallery</Link><Link to={`/videos/${year}`}>Video gallery</Link><Link to={`/odia/${year}`}>Odia edition</Link></div></section>
  </>;
}
function AllMedia({type}) {
  const allPosts = usePosts();

  const items = unique(
    allPosts.flatMap(p =>
      type === "photos" ? p.images || [] : p.videos || []
    )
  );
  return <><PageIntro eyebrow="THE VISUAL ARCHIVE" title={type==="photos"?<>Photographs that <em>tell our story</em></>:<>Moving memories, <em>forever</em></>} sub="Original media references from your Blogger export, displayed in the new archive."/>
    <section className="section content-section"><div className="section-heading"><span className="eyebrow">ALL YEARS · 2018–2025</span><h2>{items.length} {type==="photos"?"photo references":"video references"}</h2></div><MediaGrid items={items} type={type==="photos"?"photographs":"videos"}/></section></>;
}
function OdiaIndex() {
  const allPosts = usePosts();
  const YEARS = getYears(allPosts);
 return <><PageIntro eyebrow="ଆମ ସଂସ୍କୃତି · ଆମ ପରମ୍ପରା" title={<>ଓଡ଼ିଆ <em>ସ୍ମୃତି</em></>} sub="ଆମ ଡୋଳଯାତ୍ରାର ବର୍ଷକ୍ରମିକ ସ୍ମୃତି ଓ ଉତ୍ସବ।"/><section className="section compact"><div className="year-grid">{YEARS.map(y=><Link className="year-card color-2" key={y} to={`/odia/${y}`}><span className="year-index">ଓଡ଼ିଆ ସଂସ୍କରଣ</span><strong>{y}</strong><span>ଡୋଳଯାତ୍ରା ସ୍ମୃତି</span><i>↗</i></Link>)}</div></section></>;
}
function Anthem() {
 return <><PageIntro eyebrow="OUR FAMILY MELODY" title={<>The Gopal <em>Anthem</em></>} sub="A melody that brings our memories together."/><section className="section anthem-page"><div className="anthem-player"><div className="music-disc">♫</div><h2>THE GOPAL ANTHEM</h2><p>Press play and relive the spirit of togetherness.</p><audio controls preload="none"><source src={ANTHEM} type="audio/mpeg"/></audio></div></section></>;
}

function AllPosts() {
  const allPosts = usePosts();

  return <>
    <PageIntro
      eyebrow="COMPLETE ARCHIVE"
      title={<>Every post, <em>preserved</em></>}
      sub="All imported and newly published Dola Yatra stories."
    />

    <section className="section compact post-index">
      {allPosts.map(p => (
        <article key={p.id} className="post-index-card">
          <span>
            {p.year || "SPECIAL"} · {p.language.toUpperCase()}
          </span>
          <h3>{p.title}</h3>
          <p>{(p.images || []).length} photo refs · {(p.videos || []).length} video refs</p>
          <Link to={`/archive/${p.slug}`}>Open post ↗</Link>
        </article>
      ))}
    </section>
  </>;
}
function SinglePost() {
  const {slug} = useParams();
  const allPosts = usePosts();
  const p = allPosts.find(x => x.slug === slug);
 if(!p) return <PageIntro eyebrow="ARCHIVE" title="Post not found"/>;
 return <><PageIntro eyebrow={`${p.year||"SPECIAL"} · ${p.language.toUpperCase()}`} title={p.title}/><section className="section content-section"><article className="memory-post"><div className="imported-content" dangerouslySetInnerHTML={{__html:p.contentHtml}}/></article><MediaGrid items={p.images} type="photographs"/><MediaGrid items={p.videos} type="videos"/></section></>;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function Winners() {
  const [winners, setWinners] = useState([]);
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedYear, setSelectedYear] = useState("all");

  useEffect(() => {
    let active = true;

    async function fetchWinnersAndPapers() {
      setLoading(true);
      setError("");

      const [winnerResult, paperResult] = await Promise.all([
        supabase
          .from("winners")
          .select("*")
          .order("year", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("quiz_papers")
          .select("*")
          .order("year", { ascending: false })
      ]);

      if (!active) return;

      if (winnerResult.error) {
        setError(winnerResult.error.message);
      } else {
        setWinners(winnerResult.data || []);
      }

      if (paperResult.error) {
        setError(previous =>
          previous
            ? `${previous}\n${paperResult.error.message}`
            : paperResult.error.message
        );
      } else {
        setPapers(paperResult.data || []);
      }

      setLoading(false);
    }

    fetchWinnersAndPapers();

    return () => {
      active = false;
    };
  }, []);

  const years = [...new Set([
    ...winners.map(item => String(item.year)),
    ...papers.map(item => String(item.year))
  ])].sort((a, b) => Number(b) - Number(a));

  const visibleYears = selectedYear === "all" ? years : [selectedYear];

  function renderWinnerCard(currentYear, competitionName, category) {
    const winner = winners.find(item =>
      String(item.year) === currentYear &&
      item.competition_name === competitionName &&
      item.category === category
    );

    if (!winner) {
      return (
        <article className="winner-card winner-card-empty" key={`${competitionName}-${category}`}>
          <div className="winner-photo-placeholder">🏆</div>
          <div className="winner-card-content">
            <span className="winner-year">{category} · {competitionName}</span>
            <h3>Winner details coming soon</h3>
          </div>
        </article>
      );
    }

    return (
      <article className="winner-card" key={winner.id}>
        {winner.photo_url ? (
          <img src={winner.photo_url} alt={winner.winner_name} loading="lazy" className="winner-photo"  />
        ) : (
          <div className="winner-photo-placeholder">🏆</div>
        )}
        <div className="winner-card-content">
          <span className="winner-year">{winner.year} · {category}</span>
          <h3>{winner.winner_name}</h3>
          <p>{competitionName}</p>
          <strong>🥇 First Place</strong>
          {winner.details && <p className="winner-details">{winner.details}</p>}
        </div>
      </article>
    );
  }

  return (
    <main className="winners-page">
      <section className="winners-hero">
        <p>OUR ACHIEVERS</p>
        <h1>Champions of Dola Yatra</h1>
        <span>Celebrating knowledge, creativity and young talent.</span>
      </section>

      <section className="winners-content">
        <div className="winners-heading">
          <h2>Hall of Fame 🏆</h2>
          <select
            value={selectedYear}
            onChange={event => setSelectedYear(event.target.value)}
          >
            <option value="all">All Years</option>
            {years.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>

        {loading && <p>Loading winners and question papers...</p>}
        {error && <p className="winners-error">{error}</p>}

        {!loading && !error && years.length === 0 && (
          <p className="winners-empty">
            No winners or question papers have been added yet.
          </p>
        )}

        {!loading && !error && visibleYears.map(currentYear => {
          const yearPapers = papers.filter(
            paper => String(paper.year) === currentYear
          );

          return (
            <section className="winner-year-section" key={currentYear}>
              <div className="section-heading">
                <span className="eyebrow">DOLA YATRA ACHIEVERS</span>
                <h2>{currentYear} <em>Winners</em></h2>
              </div>

              <h3 className="winner-category-heading">Quiz Competition</h3>
              <div className="winners-grid">
                {renderWinnerCard(currentYear, "Quiz Competition", "Senior")}
                {renderWinnerCard(currentYear, "Quiz Competition", "Junior")}
              </div>

              <h3 className="winner-category-heading">Drawing Competition</h3>
              <div className="winners-grid">
                {renderWinnerCard(currentYear, "Drawing Competition", "Senior")}
                {renderWinnerCard(currentYear, "Drawing Competition", "Junior")}
              </div>

              <div className="quiz-papers-section">
                <div className="section-heading">
                  <span className="eyebrow">TEST YOUR KNOWLEDGE</span>
                  <h3>Quiz Question Papers</h3>
                </div>

                <div className="quiz-paper-grid">
                  {["Junior", "Senior"].map(category => {
                    const paper = yearPapers.find(
                      item => item.category === category
                    );

                    return (
                      <article className="quiz-paper-card" key={category}>
                        <span className="winner-year">{currentYear}</span>
                        <h4>{category} Question Paper</h4>

                        {paper ? (
                          <>
                            <p>{paper.title}</p>
                            <div className="quiz-paper-actions">
                              <a href={paper.file_url} target="_blank" rel="noreferrer">
                                View paper ↗
                              </a>
                              <a
                                href={paper.file_url.replace("/upload/", "/upload/fl_attachment/")}
                                target="_blank"
                                rel="noreferrer"
                                download={paper.original_filename}
                              >
                                Download ↓
                              </a>
                            </div>
                          </>
                        ) : (
                          <p>Question paper will be available soon.</p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </section>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />

      <PostsProvider>
        <div className="app-shell">
          <Header />

          <main>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/memories" element={<Archive />} />
              <Route path="/memories/:year" element={<YearPage />} />

              <Route path="/gallery" element={<AllMedia type="photos" />} />
              <Route path="/gallery/:year" element={<YearPage mode="photos" />} />

              <Route path="/videos" element={<AllMedia type="videos" />} />
              <Route path="/videos/:year" element={<YearPage mode="videos" />} />

              <Route path="/odia" element={<OdiaIndex />} />
              <Route path="/odia/:year" element={<YearPage language="odia" />} />

              <Route path="/anthem" element={<Anthem />} />
              <Route path="/archive" element={<AllPosts />} />
              <Route path="/archive/:slug" element={<SinglePost />} />

              <Route path="/winners" element={<Winners />} />
              <Route path="/family-tree" element={<FamilyTree />} />

              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin/forgot-password" element={<ForgotPassword />} />
              <Route path="/admin/reset-password" element={<ResetPassword />} />

              <Route
                path="/admin"
                element={
                  <AdminGate>
                    <AdminDashboard />
                  </AdminGate>
                }
              />

              <Route
                path="/admin/stories"
                element={
                  <AdminGate>
                    <AdminStories />
                  </AdminGate>
                }
              />

              <Route
                path="/admin/media"
                element={
                  <AdminGate>
                    <AdminMedia />
                  </AdminGate>
                }
             />

             <Route
               path="/admin/winners"
               element={
                  <AdminGate>
                   <AdminWinners />
                 </AdminGate>
                }
             />

             <Route
               path="/admin/family"
               element={
                 <AdminGate>
                   <FamilyMembers />
                 </AdminGate>
               }
             />


              <Route
                path="*"
                element={
                  <PageIntro
                    eyebrow="404"
                    title="This memory isn't here"
                    sub="Return to the archive and choose another memory."
                  />
                }
              />
            </Routes>
          </main>

          <Footer />
        </div>
      </PostsProvider>
    </BrowserRouter>
  );
}

export default App;

