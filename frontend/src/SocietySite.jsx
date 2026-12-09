import { useEffect, useState } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, CalendarDays, Code2, Mail, MapPin, Phone } from 'lucide-react'
import { api } from './api'
import './SocietySite.css'

const emptySociety = {
  profile: { name: 'Parivartan Society', shortName: 'Parivartan', contact: {}, socialLinks: {} },
  board: [],
  ocMembers: [],
  websiteCreator: null,
  history: [],
  activities: [],
  gallery: [],
  initiatives: [],
  pastConferences: [],
}

function useResource(path) {
  const [result, setResult] = useState({ path: '', data: null, error: '', loading: true })
  useEffect(() => {
    let active = true
    api(path)
      .then((data) => { if (active) setResult({ path, data, error: '', loading: false }) })
      .catch((error) => { if (active) setResult({ path, data: null, error: error.message, loading: false }) })
    return () => { active = false }
  }, [path])
  return result.path === path ? result : { data: null, error: '', loading: true }
}

function SiteFrame({ profile = emptySociety.profile, children }) {
  const contentProfile = profile || emptySociety.profile
  const socialLinks = Object.entries(contentProfile.socialLinks || {}).filter(([, url]) => safeExternalHref(url))
  const website = safeExternalHref(contentProfile.contact?.website)
  return <div className="society-site">
    <div className="society-utility">
      <div className="society-utility-inner">
        <div className="society-utility-contact">
          {contentProfile.contact?.phone && <a href={`tel:${contentProfile.contact.phone}`}><Phone size={13} />{contentProfile.contact.phone}</a>}
          {contentProfile.contact?.email && <a href={`mailto:${contentProfile.contact.email}`}><Mail size={13} />{contentProfile.contact.email}</a>}
        </div>
        <div className="society-utility-links"><Link to="/events">Upcoming events</Link><span aria-hidden="true">Â·</span><Link to="/activities">Our work</Link></div>
      </div>
    </div>
    <header className="society-nav">
      <Link to="/" className="society-brand">
        {contentProfile.logo && <img src={contentProfile.logo} alt="" />}
        <span><strong>{contentProfile.name || 'Parivartan Society'}</strong><small>Student-led society</small></span>
      </Link>
      <nav aria-label="Main navigation">
        <Link to="/">Home</Link><Link to="/about">About</Link><Link to="/activities">Our work</Link>
        <Link to="/events">Events</Link><Link to="/team">Our team</Link>
      </nav>
      {contentProfile.contact?.email
        ? <a className="society-nav-cta" href={`mailto:${contentProfile.contact.email}`}>Get in touch <ArrowUpRight size={15} /></a>
        : <Link className="society-nav-cta" to="/mun">Discover MUN <ArrowUpRight size={15} /></Link>}
    </header>
    {children}
    <footer className="society-footer">
      <div><strong>{contentProfile.name || 'Parivartan Society'}</strong></div>
      <div className="society-footer-links"><Link to="/about">About</Link><Link to="/activities">Activities</Link><Link to="/events">Events</Link><Link to="/mun">Parivartan MUN</Link></div>
      {(contentProfile.contact?.email || contentProfile.contact?.phone || website || socialLinks.length > 0) && <div className="society-footer-contact">{contentProfile.contact?.email && <a href={`mailto:${contentProfile.contact.email}`}>{contentProfile.contact.email}</a>}{contentProfile.contact?.phone && <a href={`tel:${contentProfile.contact.phone}`}>{contentProfile.contact.phone}</a>}{website && <a href={website} target="_blank" rel="noreferrer">Website</a>}{socialLinks.map(([name, url]) => <a href={safeExternalHref(url)} key={name} target="_blank" rel="noreferrer">{name}</a>)}</div>}
    </footer>
  </div>
}

function ContentState({ loading, error, children }) {
  if (loading) return <div className="society-state">Loading Parivartan Society...</div>
  if (error) return <div className="society-state society-error"><h1>We could not load this page.</h1><p>{error}</p></div>
  return children
}

function SectionTitle({ eyebrow, title, description, href, linkLabel = 'Explore' }) {
  return <div className="society-section-title"><div><p className="society-eyebrow">{eyebrow}</p><h2>{title}</h2>{description && <p>{description}</p>}</div>{href && <Link to={href} className="society-text-link">{linkLabel}<ArrowRight size={16} /></Link>}</div>
}

function InitiativeLink({ href, children, className }) {
  const externalHref = safeExternalHref(href)
  if (externalHref) {
    return <a className={className} href={externalHref} target="_blank" rel="noreferrer">{children}</a>
  }
  return <Link className={className} to={href || '/events'}>{children}</Link>
}

function isUpcomingEvent(event) {
  if (event.category === 'mun') {
    if (!['upcoming', 'active'].includes(event.status)) return false
    const lastDay = String(event.endsAt || event.startsAt || '').slice(0, 10)
    return !lastDay || lastDay >= new Date().toISOString().slice(0, 10)
  }
  if (event.status !== 'published' || !event.startsAt) return false
  const end = new Date(event.endsAt || event.startsAt).getTime()
  return Number.isFinite(end) && end >= Date.now()
}

function isEventRegistrationOpen(event) {
  if (event.category === 'mun') {
    const deadline = String(event.registrationClosesAt || '').slice(0, 10)
    return ['upcoming', 'active'].includes(event.status)
      && Boolean(event.registrationOpen)
      && (!deadline || new Date().toISOString().slice(0, 10) <= deadline)
  }
  const now = Date.now()
  const opensAt = event.registrationOpensAt ? new Date(event.registrationOpensAt).getTime() : 0
  const closesAt = event.registrationClosesAt ? new Date(event.registrationClosesAt).getTime() : Number.MAX_SAFE_INTEGER
  return event.status === 'published'
    && Boolean(event.registrationUrl)
    && opensAt <= now
    && closesAt >= now
}

function upcomingEventDate(event) {
  if (!event.startsAt) return 'Dates to be announced'
  const start = formatDate(event.startsAt)
  if (!event.endsAt || new Date(event.startsAt).toDateString() === new Date(event.endsAt).toDateString()) return start
  return `${start} - ${formatDate(event.endsAt)}`
}

function SocietyHome() {
  const { data, error, loading } = useResource('/society')
  const { data: eventsData } = useResource('/society/events')
  const { profile, board, ocMembers, websiteCreator, history, activities, gallery, initiatives } = data || emptySociety
  const featured = initiatives?.[0]
  const upcomingEvents = (eventsData || [])
    .filter(isUpcomingEvent)
    .sort((a, b) => {
      const munFirst = Number(b.category === 'mun') - Number(a.category === 'mun')
      if (munFirst) return munFirst
      return (Date.parse(a.startsAt || '') || Number.MAX_SAFE_INTEGER) - (Date.parse(b.startsAt || '') || Number.MAX_SAFE_INTEGER)
    })
    .slice(0, 3)
  const heroPhoto = profile.homePhoto1 || profile.heroImage || featured?.image || gallery?.find((item) => item.image)?.image || activities?.find((item) => item.coverImage)?.coverImage || ''
  const heroPhotoAlt = profile.homePhoto1 || profile.heroImage ? profile.name : gallery?.find((item) => item.image)?.caption || featured?.title || 'Parivartan Society community'
  const thumbnails = gallery?.filter((item) => item.image && item.image !== heroPhoto).slice(0, 6) || []
  return <SiteFrame profile={profile}>
    <ContentState loading={loading} error={error}>
      <main>
        <section className="society-home-hero">
          <div className="society-home-inner">
            <div className="society-home-copy">
              <p className="society-home-kicker"><span />{profile.shortName || 'Parivartan'} Â· Student-led society</p>
              <h1>Meet the people behind<br /><span>Parivartan Society.</span></h1>
              <p className="society-home-intro">{profile.introduction || 'We bring students together through Model UN, events, and community projects.'}</p>
              <div className="society-home-actions">
                <Link className="society-home-primary" to="/activities">Explore our work <ArrowRight size={17} /></Link>
                <Link className="society-home-secondary" to="/about">Our story <ArrowUpRight size={16} /></Link>
              </div>
              <div className="society-home-highlights">
                <div><span className="society-highlight-icon"><CalendarDays size={19} /></span><span><strong>{activities?.length ?? 0}</strong><small>projects and activities</small></span></div>
                <div><span className="society-highlight-icon"><CalendarDays size={18} /></span><span><strong>{initiatives?.length ?? 0}</strong><small>featured initiatives</small></span></div>
              </div>
            </div>
            <div className="society-home-collage" aria-label="Parivartan Society community highlights">
              <article className="society-home-photo">
                {heroPhoto
                  ? <img src={heroPhoto} alt={heroPhotoAlt} />
                  : <div className="society-home-photo-placeholder"><span>PARIVARTAN<br />SOCIETY</span></div>}
                <div className="society-home-photo-caption"><span>{featured?.eyebrow || 'Parivartan Society'}</span><strong>{featured?.title || 'Events and projects from our community.'}</strong></div>
              </article>
              <Link className={`society-home-people-card society-home-explore-card${profile.homePhoto2 ? ' has-photo' : ''}`} to="/events">
                {profile.homePhoto2 && <img className="society-home-card-photo" src={profile.homePhoto2} alt="" />}
                <strong>Explore events</strong>
                <span>Model UN, workshops, and community projects.</span>
                <span className="society-home-card-link">See whatâ€™s coming <ArrowRight size={14} /></span>
              </Link>
              <Link className={`society-home-purpose-card${profile.homePhoto3 ? ' has-photo' : ''}`} to="/activities">
                {profile.homePhoto3 && <img className="society-home-card-photo" src={profile.homePhoto3} alt="" />}
                {!profile.homePhoto3 && <span className="society-purpose-icon"><CalendarDays size={20} /></span>}<strong>Our projects</strong><span>See the work students are building together.</span>
              </Link>
              <div className="society-home-thumbnails">
                {thumbnails.length ? thumbnails.map((item) => <img src={item.image} alt={item.caption || item.eventName || 'Parivartan Society event'} key={item._id} />) : <div className="society-home-thumbnail-note">Events <span>Â·</span> Conferences <span>Â·</span> Community projects</div>}
              </div>
            </div>
          </div>
        </section>

        {upcomingEvents.length > 0 && <section className="society-upcoming-section" aria-labelledby="society-upcoming-title">
          <div className="society-upcoming-heading">
            <div><p className="society-eyebrow">On the calendar</p><h2 id="society-upcoming-title">Upcoming events</h2><p>Join us at an upcoming conference or society event.</p></div>
            <Link className="society-upcoming-all" to="/events">View all events <ArrowRight size={16} /></Link>
          </div>
          <div className="society-upcoming-feature">
            <UpcomingEventCard event={upcomingEvents[0]} fallbackImage={profile.homePhoto1 || profile.heroImage} />
          </div>
          {upcomingEvents.length > 1 && <div className="society-upcoming-more">
            {upcomingEvents.slice(1).map((event) => <UpcomingEventCard event={event} fallbackImage={profile.homePhoto2 || profile.heroImage} compact key={event._id} />)}
          </div>}
        </section>}

        <section className="society-intro">
          <div><p className="society-eyebrow">Who we are</p><h2>About Parivartan Society.</h2></div>
          <div><p>{profile.introduction || 'We bring students together through Model UN, events, and community projects.'}</p><Link className="society-text-link" to="/about">About us <ArrowRight size={16} /></Link></div>
        </section>

        {activities?.length > 0 && <section className="society-section">
          <SectionTitle eyebrow="Our work" title="What we do" description="Activities, workshops, and events from Parivartan Society." href="/activities" linkLabel="All activities" />
          <div className="society-card-grid">{activities.slice(0, 3).map((activity) => <article className="society-card" key={activity._id}>
            <Link to={`/activities/${activity.slug}`} className="society-card-image">{activity.coverImage && <img src={activity.coverImage} alt="" loading="lazy" />}</Link>
            <p className="society-eyebrow">{activity.category || 'Activity'}</p><h3><Link to={`/activities/${activity.slug}`}>{activity.title}</Link></h3><p>{activity.excerpt}</p>
          </article>)}</div>
        </section>}

        {history?.length > 0 && <section className="society-history-strip">
          <div><p className="society-eyebrow">Our story</p><h2>Parivartan Society through the years.</h2><Link className="society-text-link" to="/history">View our history <ArrowRight size={16} /></Link></div>
          <div className="society-milestone-list">{history.slice(0, 3).map((item) => <article key={item._id}><time>{formatDate(item.date, { year: 'numeric' })}</time><div><h3>{item.title}</h3><p>{item.description}</p></div></article>)}</div>
        </section>}

        <LeadershipSection board={board} ocMembers={ocMembers} websiteCreator={websiteCreator} />

        {gallery?.length > 0 && <section className="society-gallery-preview">
          <SectionTitle eyebrow="Gallery" title="Parivartan Society events." href="/gallery" linkLabel="View gallery" />
          <GalleryGrid items={gallery.slice(0, 4)} />
        </section>}
      </main>
    </ContentState>
  </SiteFrame>
}

function UpcomingEventCard({ event, fallbackImage, compact = false }) {
  const registrationOpen = isEventRegistrationOpen(event)
  const destination = event.category === 'mun' && registrationOpen
    ? `/register?conferenceId=${encodeURIComponent(event._id)}`
    : registrationOpen
      ? event.registrationUrl
      : event.href
  const actionLabel = registrationOpen ? 'Register now' : event.category === 'mun' ? 'Conference details' : 'Event details'
  const category = event.category === 'mun' ? 'Model United Nations' : (event.category || 'Society event').replaceAll('-', ' ')
  const description = event.tagline || event.description || 'Join Parivartan Society for this upcoming event.'

  return <article className={`society-upcoming-card${compact ? ' is-compact' : ''}`}>
    <div className="society-upcoming-image">
      {event.coverImage || fallbackImage
        ? <img src={event.coverImage || fallbackImage} alt="" loading="lazy" />
        : <div className="society-upcoming-image-placeholder"><CalendarDays size={34} /><span>{category}</span></div>}
      <span className="society-upcoming-image-label">{event.year || event.edition || category}</span>
    </div>
    <div className="society-upcoming-copy">
      <p className="society-upcoming-category">{category}</p>
      <h3>{event.name}</h3>
      <p className="society-upcoming-description">{description}</p>
      <div className="society-upcoming-facts">
        <span><CalendarDays size={16} />{upcomingEventDate(event)}</span>
        <span><MapPin size={16} />{event.venue || event.location || 'Venue to be announced'}</span>
      </div>
      <InitiativeLink className="society-upcoming-action" href={destination}>{actionLabel}<ArrowRight size={16} /></InitiativeLink>
    </div>
  </article>
}

function SocietyAbout() {
  const { data, error, loading } = useResource('/society')
  const { profile } = data || emptySociety
  return <SiteFrame profile={profile}><ContentState loading={loading} error={error}><main className="society-interior">
    <p className="society-eyebrow">About Parivartan</p><h1>A place for ideas to become action.</h1><p className="society-lead">{profile.introduction}</p>
    <div className="mission-grid"><article><p className="society-eyebrow">Our mission</p><h2>Why we gather</h2><p>{profile.mission || 'Our mission is being prepared.'}</p></article><article><p className="society-eyebrow">Our vision</p><h2>What we work toward</h2><p>{profile.vision || 'Our vision is being prepared.'}</p></article></div>
    {(profile.objectives?.length > 0 || profile.values?.length > 0) && <div className="principle-grid">{(profile.objectives || []).map((item, index) => <article key={`objective-${index}`}><span>0{index + 1}</span><p>{item}</p></article>)}{(profile.values || []).map((item, index) => <article key={`value-${index}`}><span>V{index + 1}</span><p>{item}</p></article>)}</div>}
  </main></ContentState></SiteFrame>
}

function SocietyHistory() {
  const { data, error, loading } = useResource('/society')
  const society = data || emptySociety
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}><main className="society-interior">
    <p className="society-eyebrow">Our history</p><h1>How we got here.</h1><p className="society-lead">A record of the people, milestones, and work that shaped Parivartan Society.</p>
    {society.history.length ? <div className="full-timeline">{society.history.map((item) => <article key={item._id}><time>{formatDate(item.date, { year: 'numeric' })}</time><div>{item.photo && <img src={item.photo} alt="" loading="lazy" />}<h2>{item.title}</h2><p>{item.description}</p></div></article>)}</div> : <p className="society-empty">History milestones will appear here as they are published.</p>}
  </main></ContentState></SiteFrame>
}

function SocietyActivities() {
  const { data: activities = [], error, loading } = useResource('/society/activities')
  const { data: societyData } = useResource('/society')
  const society = societyData || emptySociety
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}><main className="society-interior">
    <p className="society-eyebrow">What we do</p><h1>Make room for better ideas.</h1><p className="society-lead">Explore the activities and initiatives created by Parivartan Society.</p>
    {activities.length ? <div className="society-card-grid">{activities.map((activity) => <article className="society-card" key={activity._id}>
      <Link to={`/activities/${activity.slug}`} className="society-card-image">{activity.coverImage && <img src={activity.coverImage} alt="" loading="lazy" />}</Link><p className="society-eyebrow">{activity.category || 'Activity'}{activity.date && ` Â· ${formatDate(activity.date)}`}</p><h2><Link to={`/activities/${activity.slug}`}>{activity.title}</Link></h2><p>{activity.excerpt}</p><Link className="society-text-link" to={`/activities/${activity.slug}`}>Read more <ArrowRight size={16} /></Link>
    </article>)}</div> : <p className="society-empty">Published activities will appear here.</p>}
  </main></ContentState></SiteFrame>
}

function ActivityDetail() {
  const { slug } = useParams()
  const { data: activity, error, loading } = useResource(`/society/activities/${encodeURIComponent(slug)}`)
  const { data: societyData } = useResource('/society')
  const society = societyData || emptySociety
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}>{activity && <main className="society-interior article-page">
    {activity.coverImage && <img className="article-cover" src={activity.coverImage} alt="" />}
    <p className="society-eyebrow">{activity.category || 'Parivartan activity'}{activity.date && ` Â· ${formatDate(activity.date)}`}</p><h1>{activity.title}</h1>{activity.excerpt && <p className="society-lead">{activity.excerpt}</p>}
    <div className="article-body">{activity.description.split('\n').filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
  </main>}</ContentState></SiteFrame>
}

function SocietyTeam() {
  const { data, error, loading } = useResource('/society')
  const society = data || emptySociety
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}><main className="society-team-page">
    <LeadershipSection board={society.board} ocMembers={society.ocMembers} websiteCreator={society.websiteCreator} />
  </main></ContentState></SiteFrame>
}

function LeadershipSection({ board = [], ocMembers = [], websiteCreator }) {
  const hasTeamMembers = board.length > 0 || ocMembers.length > 0
  if (!hasTeamMembers && !websiteCreator) return null
  return <>
    {hasTeamMembers && <section className="leadership-section">
      <div className="leadership-section-heading"><p className="society-eyebrow">Our people</p><h2>The People Behind Parivartan</h2><p>Meet the people, visionaries, and dedicated individuals working together to make every initiative possible.</p></div>
      {board.length > 0 && <div className="leadership-group">
        <h3>Board of Directors</h3>
        <div className="leadership-card-grid">{board.map((member, index) => <TeamMemberCard member={member} group="Board of Directors" key={member._id} index={index} />)}</div>
      </div>}
      {ocMembers.length > 0 && <div className="leadership-group">
        <h3>Organizing Committee</h3>
        <div className="leadership-card-grid">{ocMembers.map((member, index) => <TeamMemberCard member={member} group="Organizing Committee" key={member._id} index={index} />)}</div>
      </div>}
    </section>}
    {websiteCreator && <section className="website-creator-recognition">
      <div className="website-creator-photo"><img src={websiteCreator.photo} alt={websiteCreator.name} loading="lazy" /></div>
      <div className="website-creator-copy"><p className="society-eyebrow">Special recognition</p><h2>Website Creator</h2><h3>{websiteCreator.name}</h3><p>{websiteCreator.designation}</p></div>
    </section>}
  </>
}

function TeamMemberCard({ member, group, index }) {
  const designation = member.designation || member.position
  const initials = member.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2)
  const socialLinks = Object.entries(member.socialLinks || {})
    .filter(([platform, url]) => ['linkedin', 'facebook', 'instagram'].includes(platform) && safeExternalHref(url))
  const socialLabels = { linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram' }
  return <article className={`leadership-card${member.isWebsiteCreator ? ' is-website-creator' : ''}`} style={{ '--member-index': index }}>
    <div className="leadership-card-photo">
      {member.photo ? <img src={member.photo} alt={member.name} loading="lazy" /> : <span aria-hidden="true">{initials}</span>}
      <span className="leadership-card-group">{group}</span>
      {member.isWebsiteCreator && <span className="leadership-creator-badge"><Code2 size={13} />Website Creator</span>}
    </div>
    <div className="leadership-card-copy">
      <h4>{member.name}</h4>
      {designation && <p className="leadership-designation">{designation}</p>}
      {member.department && <p className="leadership-department">{member.department}</p>}
      {member.phone && <a className="leadership-phone" href={`tel:${member.phone}`}><Phone size={14} />{member.phone}</a>}
      {socialLinks.length > 0 && <nav className="leadership-social-links" aria-label={`${member.name} social profiles`}>
        {socialLinks.map(([platform, url]) => <a href={safeExternalHref(url)} key={platform} target="_blank" rel="noreferrer">{socialLabels[platform]}<ArrowUpRight size={12} /></a>)}
      </nav>}
    </div>
  </article>
}

function SocietyGallery() {
  const { data: galleryData, error, loading } = useResource('/society/gallery')
  const { data: societyData } = useResource('/society')
  const society = societyData || emptySociety
  const items = galleryData || []
  const categories = [...new Set(items.map((item) => item.category).filter(Boolean))]
  const [category, setCategory] = useState('')
  const filtered = category ? items.filter((item) => item.category === category) : items
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}><main className="society-interior">
    <p className="society-eyebrow">Society gallery</p><h1>Shared moments, kept close.</h1>
    {categories.length > 0 && <div className="gallery-filters"><button className={!category ? 'selected' : ''} onClick={() => setCategory('')}>All</button>{categories.map((item) => <button className={category === item ? 'selected' : ''} key={item} onClick={() => setCategory(item)}>{item}</button>)}</div>}
    {filtered.length ? <GalleryGrid items={filtered} /> : <p className="society-empty">Gallery photographs will appear here.</p>}
  </main></ContentState></SiteFrame>
}

function GalleryGrid({ items }) {
  return <div className="society-gallery-grid">{items.map((item) => <figure key={item._id}>
    <img src={item.image} alt={item.caption || item.eventName || 'Parivartan Society event'} loading="lazy" />
    {(item.caption || item.eventName || item.date) && <figcaption>{item.eventName && <strong>{item.eventName}</strong>}{item.caption && <span>{item.caption}</span>}{item.date && <time>{formatDate(item.date)}</time>}</figcaption>}
  </figure>)}</div>
}

function SocietyEvents() {
  const { data: eventData, error, loading } = useResource('/society/events')
  const events = eventData || []
  const { data: societyData } = useResource('/society')
  const society = societyData || emptySociety
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}><main className="society-interior">
    <p className="society-eyebrow">Events & initiatives</p><h1>Come be part of it.</h1><p className="society-lead">Discover gatherings and programs hosted by Parivartan Society.</p>
    {events.length ? <div className="society-event-list">{events.map((event) => <EventCard event={event} key={event._id} />)}</div> : <p className="society-empty">Published events will appear here. Explore <Link to="/mun">Parivartan MUN</Link> in the meantime.</p>}
  </main></ContentState></SiteFrame>
}

function EventCard({ event }) {
  return <article className="society-event-card">
    <Link to={event.href || `/events/${event.slug}`} className="event-card-image">{event.coverImage && <img src={event.coverImage} alt="" loading="lazy" />}</Link>
    <div><p className="society-eyebrow">{event.category.replaceAll('-', ' ')}{event.year ? ` Â· ${event.year}` : ''}</p><h2><Link to={event.href || `/events/${event.slug}`}>{event.name}</Link></h2><p>{event.description}</p><p className="event-metadata">{event.startsAt && <span><CalendarDays size={15} />{formatDateTime(event.startsAt)}</span>}{event.location && <span><MapPin size={15} />{event.location}</span>}</p></div>
  </article>
}

function EventDetail() {
  const { slug } = useParams()
  const { data: event, error, loading } = useResource(`/society/events/${encodeURIComponent(slug)}`)
  const { data: societyData } = useResource('/society')
  const society = societyData || emptySociety
  const now = new Date()
  const beforeOpen = event?.registrationOpensAt && now < new Date(event.registrationOpensAt)
  const afterClose = event?.registrationClosesAt && now > new Date(event.registrationClosesAt)
  const canRegister = event?.status === 'published' && event.registrationUrl && !beforeOpen && !afterClose
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}>{event && <main className="society-interior article-page">
    {event.coverImage && <img className="article-cover" src={event.coverImage} alt="" />}
    <p className="society-eyebrow">{event.category.replaceAll('-', ' ')}{event.edition && ` Â· ${event.edition}`}</p><h1>{event.name}</h1><p className="society-lead">{event.description}</p>
    <dl className="event-facts"><div><dt>Date</dt><dd>{event.startsAt ? formatDateTime(event.startsAt) : 'To be announced'}</dd></div><div><dt>Venue</dt><dd>{[event.venue, event.location].filter(Boolean).join(' Â· ') || 'To be announced'}</dd></div>{event.registrationFee !== undefined && <div><dt>Registration fee</dt><dd>Rs. {Number(event.registrationFee).toLocaleString()}</dd></div>}<div><dt>Registration</dt><dd>{beforeOpen ? `Opens ${formatDateTime(event.registrationOpensAt)}` : afterClose ? 'Closed' : 'See registration information below'}</dd></div></dl>
    {canRegister && <a className="society-button" href={event.registrationUrl} target={event.registrationUrl.startsWith('http') ? '_blank' : undefined} rel="noreferrer">Register for this event <ArrowUpRight size={16} /></a>}
    {event.gallery?.length > 0 && <GalleryGrid items={event.gallery.map((item) => ({ ...item, image: item.url, eventName: event.name }))} />}
  </main>}</ContentState></SiteFrame>
}

function MunLanding() {
  const { slug } = useParams()
  const { data: conference, error, loading } = useResource(slug ? `/conferences/slug/${encodeURIComponent(slug)}` : '/conferences/active')
  const { data: societyData } = useResource('/society')
  const { data: galleryData } = useResource('/society/gallery')
  const society = societyData || emptySociety
  const previousConferences = society.pastConferences.filter((item) => item.slug !== conference?.slug)
  const munGallery = (galleryData || []).filter((item) => `${item.category || ''} ${item.eventName || ''}`.toLowerCase().includes('mun'))
  const registrationOpen = conference && ['upcoming', 'active'].includes(conference.status)
    && conference.registrationOpen
    && (!conference.registrationDeadline || new Date().toISOString().slice(0, 10) <= conference.registrationDeadline.slice(0, 10))
  const dateText = conference?.startDate ? `${formatDate(conference.startDate)}${conference.endDate ? ` â€“ ${formatDate(conference.endDate)}` : ''}` : 'Dates to be announced'
  const theme = conference?.theme || {}
  const themeStyle = {
    '--mun-primary': theme.primary || '#28251f',
    '--mun-accent': theme.accent || '#a5533f',
    '--mun-background': theme.background || '#f7f4ed',
    '--mun-text': theme.text || '#28251f',
  }
  return <SiteFrame profile={society.profile}><ContentState loading={loading} error={error}>{conference && <main className="mun-site" style={themeStyle}>
    <header className="mun-nav"><Link to="/" className="mun-back">â† Parivartan Society</Link><a className="mun-identity" href="#mun-top">{conference.logo && <img src={conference.logo} alt="" />}<span>{conference.name}</span></a>{registrationOpen && <Link className="mun-nav-action" to={`/register?conferenceId=${encodeURIComponent(conference._id)}`}>Register</Link>}</header>
    <section className={`mun-hero ${conference.coverImage ? 'has-image' : ''}`} id="mun-top" style={conference.coverImage ? { backgroundImage: `linear-gradient(90deg,rgba(24,22,19,.78),rgba(24,22,19,.16)),url("${conference.coverImage}")` } : undefined}>
      <div><p className="society-eyebrow">{conference.shortName} Â· {conference.year} Â· Edition {conference.edition}</p><h1>{conference.name}</h1><p>{conference.tagline || conference.description}</p><div className="mun-facts"><span><CalendarDays size={17} />{dateText}</span><span><MapPin size={17} />{conference.venue || 'Venue to be announced'}</span></div>{registrationOpen ? <Link className="society-button" to={`/register?conferenceId=${encodeURIComponent(conference._id)}`}>Register as a delegate <ArrowRight size={16} /></Link> : <span className="society-registration-closed">Registration is currently closed</span>}</div>
    </section>
    <section className="mun-about"><p className="society-eyebrow">About this edition</p><h2>Ideas, dialogue, and diplomacy.</h2><p>{conference.description}</p><p><strong>Eligibility:</strong> {conference.eligibility || 'See registration guidance'} Â· <strong>Fee:</strong> Rs. {Number(conference.registrationFee).toLocaleString()}</p>{conference.registrationDeadline && <p><strong>Registration closes:</strong> {formatDate(conference.registrationDeadline)}</p>}</section>
    <section className="mun-committees"><p className="society-eyebrow">The committees</p><h2>Find your room.</h2><div className="mun-committee-grid">{(conference.committees || []).map((committee) => <article key={committee.name}><h3>{committee.name}</h3><p>{committee.description}</p>{committee.agenda && <p><strong>Agenda:</strong> {committee.agenda}</p>}</article>)}</div></section>
    {conference.announcements?.length > 0 && <section className="mun-about"><p className="society-eyebrow">Updates</p><h2>From the secretariat</h2>{conference.announcements.map((item) => <article className="mun-announcement" key={item._id || item.title}><h3>{item.title}</h3><p>{item.body}</p></article>)}</section>}
    {previousConferences.length > 0 && <section className="mun-about"><p className="society-eyebrow">Previous editions</p><h2>Conferences that came before.</h2><div className="mun-previous-grid">{previousConferences.map((edition) => <Link className="mun-edition-card" key={edition._id} to={`/mun/${edition.slug}`}>{edition.coverImage && <img src={edition.coverImage} alt="" loading="lazy" />}<span>{edition.shortName} Â· {edition.year} Â· Edition {edition.edition}</span><strong>{edition.name}</strong><ArrowRight size={16} /></Link>)}</div></section>}
    {munGallery.length > 0 && <section className="mun-about"><p className="society-eyebrow">Past MUN moments</p><h2>People, rooms, and resolutions.</h2><GalleryGrid items={munGallery} /></section>}
    <section className="mun-footer"><Link to="/">Parivartan Society</Link>{conference.contact?.email && <a href={`mailto:${conference.contact.email}`}>{conference.contact.email}</a>}{conference.contact?.phone && <a href={`tel:${conference.contact.phone}`}>{conference.contact.phone}</a>}{safeExternalHref(conference.contact?.website) && <a href={safeExternalHref(conference.contact.website)} target="_blank" rel="noreferrer">Website</a>}{Object.entries(conference.socialLinks || {}).filter(([, url]) => safeExternalHref(url)).map(([name, url]) => <a href={safeExternalHref(url)} key={name} target="_blank" rel="noreferrer">{name}</a>)}</section>
  </main>}</ContentState></SiteFrame>
}

function safeExternalHref(value) {
  if (!value) return ''
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

function formatDate(value, options = { month: 'long', day: 'numeric', year: 'numeric' }) {
  if (!value) return 'Date to be announced'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date to be announced' : date.toLocaleDateString(undefined, options)
}

function formatDateTime(value) {
  if (!value) return 'Date to be announced'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date to be announced' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export default function SocietySite() {
  return <Routes>
    <Route path="/" element={<SocietyHome />} />
    <Route path="/about" element={<SocietyAbout />} />
    <Route path="/history" element={<SocietyHistory />} />
    <Route path="/activities" element={<SocietyActivities />} />
    <Route path="/activities/:slug" element={<ActivityDetail />} />
    <Route path="/team" element={<SocietyTeam />} />
    <Route path="/gallery" element={<SocietyGallery />} />
    <Route path="/events" element={<SocietyEvents />} />
    <Route path="/events/:slug" element={<EventDetail />} />
    <Route path="/mun" element={<MunLanding />} />
    <Route path="/mun/:slug" element={<MunLanding />} />
    <Route path="*" element={<SocietyHome />} />
  </Routes>
}
