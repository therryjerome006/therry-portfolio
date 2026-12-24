import Link from "next/link";
import { Clock, ExternalLink, Globe, Languages, Mail, MapPin, MessageSquare, Pencil, Sparkles } from "lucide-react";
import { BlockButton } from "@/components/network/JoinButton";
import { ReportButton } from "@/components/network/ReportButton";
import { ShareLink } from "@/components/network/ShareLink";
import { Avatar, AvailabilityDot, mediaUrl, PortfolioCard, ServiceCard } from "@/components/talents/Cards";
import { levelNotice } from "@/lib/talents/copy";
import type { loadTalentByUsername } from "@/lib/talents/queries";
import { skillLevels, talentLanguages } from "@/lib/talents/rules";
import { experienceLine, groupedAmount, linkLabel, rateUnits, responseLabels } from "@/lib/talents/showcase";

export type TalentProfileData = NonNullable<Awaited<ReturnType<typeof loadTalentByUsername>>>;

/** The public showcase of a freelancer. Data comes from the page; this only lays it out. */
export function TalentProfileView({ talent, mine, signedIn, blocked }: { talent: TalentProfileData; mine: boolean; signedIn: boolean; blocked: boolean }) {
  const { person } = talent;
  const details = person.details;
  const works = talent.portfolio.filter((item) => mine || item.status === "published");
  const services = talent.services.filter((item) => mine || item.status === "published");
  const covers = works.flatMap((item) => item.mediaIds.slice(0, 1)).slice(0, 3);
  const rate = details.rateCents != null && details.rateCents > 0;
  const languages = person.languages.map((code) => talentLanguages.find((item) => item.code === code)?.label ?? code);
  const path = `/talents/profil/${person.username}`;
  const average = talent.reviews.length > 0 ? talent.reviews.reduce((sum, review) => sum + review.rating, 0) / talent.reviews.length : null;
  const hasContact = Boolean(details.contactEmail || details.contactUrl);

  return (
    <article className="tp">
      <header className="tp-head">
        <div className={`tp-cover is-${covers.length}`} aria-hidden="true">
          {covers.length > 0 ? covers.map((id) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={id} src={mediaUrl(id)} alt="" />
          )) : <span className="tp-cover-empty" />}
        </div>
        <div className="tp-id">
          <Avatar url={person.avatarUrl} name={person.name} size="xl" />
          <div className="tp-id-text">
            <h1>{person.name}</h1>
            <p className="tp-title">{person.title || `@${person.username}`}</p>
            <p className="tp-facts">
              <AvailabilityDot value={person.availability} />
              {details.location ? <span><MapPin size={15} aria-hidden="true" />{details.location}</span> : null}
              {details.experienceYears != null ? <span><Sparkles size={15} aria-hidden="true" />{experienceLine(details.experienceYears)}</span> : null}
              {responseLabels[details.responseTime] ? <span><Clock size={15} aria-hidden="true" />{responseLabels[details.responseTime]}</span> : null}
            </p>
            {person.categories.length > 0 ? (
              <ul className="tp-cats">{person.categories.map((item) => <li key={item.slug}><Link href={`/talents/categories/${item.slug}`}>{item.name}</Link></li>)}</ul>
            ) : null}
          </div>
          <div className="tp-actions">
            {mine ? <Link href="/talents/moi/vitrine" className="market-go"><Pencil size={15} aria-hidden="true" />Modifier ma vitrine</Link> : null}
            {!mine && services.length > 0 ? <a href="#services" className="market-go">Choisir un service</a> : null}
            <ShareLink path={path} label="Partager" />
          </div>
        </div>
      </header>

      <nav className="tp-tabs" aria-label="Sections du profil">
        {person.bio ? <a href="#a-propos">À propos</a> : null}
        <a href="#realisations">Réalisations <span>{works.length}</span></a>
        <a href="#services">Services <span>{services.length}</span></a>
        {talent.skills.length > 0 ? <a href="#competences">Compétences</a> : null}
        <a href="#avis">Avis <span>{talent.reviews.length}</span></a>
        <a href="#contact">Tarif et contact</a>
      </nav>

      <div className="tp-grid">
        <div className="tp-main">
          {person.bio ? (
            <section id="a-propos" className="tp-section">
              <h2>À propos</h2>
              <p className="tp-bio">{person.bio}</p>
            </section>
          ) : null}

          <section id="realisations" className="tp-section">
            <div className="tp-section-head">
              <h2>Réalisations</h2>
              {mine ? <Link href="/talents/moi/realisations" className="market-link">Gérer mes réalisations</Link> : null}
            </div>
            {works.length === 0 ? (
              <p className="market-muted">{mine ? "Ajoutez un premier projet avec des images : c'est ce que les clients regardent d'abord." : "Aucune réalisation visible pour le moment."}</p>
            ) : (
              <ul className="work-list">
                {works.map((item) => <li key={item.id}><PortfolioCard item={item} /></li>)}
              </ul>
            )}
          </section>

          <section id="services" className="tp-section">
            <h2>Services</h2>
            {services.length === 0 ? <p className="market-muted">Aucun service publié.</p> : (
              <ul className="market-gigs is-three">{services.map((service) => <li key={service.id}><ServiceCard service={service} /></li>)}</ul>
            )}
          </section>

          {talent.skills.length > 0 ? (
            <section id="competences" className="tp-section">
              <h2>Compétences</h2>
              <ul className="tp-skills">
                {talent.skills.map((skill) => (
                  <li key={skill.name}>
                    <strong>{skill.name}</strong>
                    <span>{skillLevels.find((level) => level.value === skill.level)?.label ?? skill.level}</span>
                  </li>
                ))}
              </ul>
              <p className="market-muted tp-note">{levelNotice}</p>
            </section>
          ) : null}

          <section id="avis" className="tp-section">
            <h2>Avis après mission{average != null ? <span className="tp-score">{average.toFixed(1)} / 5</span> : null}</h2>
            {talent.reviews.length === 0 ? <p className="market-muted">Aucun avis pour le moment. Seule une mission terminée sur TY Space permet d&apos;en laisser un.</p> : (
              <ul className="tp-reviews">
                {talent.reviews.map((review) => (
                  <li key={review.id}>
                    <p className="tp-stars" aria-label={`${review.rating} sur 5`}>{"★".repeat(review.rating)}<span>{"★".repeat(5 - review.rating)}</span></p>
                    <p>{review.body}</p>
                    {review.reply ? <p className="tp-reply"><strong>Réponse de {person.name}</strong> {review.reply}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="tp-side">
          <div className="tp-card" id="contact">
            {rate ? (
              <p className="tp-rate"><small>Tarif indicatif</small><strong>{groupedAmount(details.rateCents ?? 0)} {details.rateCurrency}</strong><span>{rateUnits[details.rateUnit]}</span></p>
            ) : (
              <p className="tp-rate"><small>Tarif</small><strong>Sur devis</strong></p>
            )}
            <dl className="tp-list">
              {languages.length > 0 ? <div><dt><Languages size={16} aria-hidden="true" />Langues</dt><dd>{languages.join(", ")}</dd></div> : null}
              {responseLabels[details.responseTime] ? <div><dt><Clock size={16} aria-hidden="true" />Réponse</dt><dd>{responseLabels[details.responseTime].replace("Répond ", "")}</dd></div> : null}
              {details.experienceYears != null ? <div><dt><Sparkles size={16} aria-hidden="true" />Expérience</dt><dd>{experienceLine(details.experienceYears)}</dd></div> : null}
            </dl>

            <div className="tp-contact">
              <p className="tp-label">Contacter</p>
              {services.length > 0 && !mine ? <a href="#services" className="tp-contact-line"><MessageSquare size={16} aria-hidden="true" />Demander un service sur TY Space</a> : null}
              <Link href={`/profil/${person.username}`} className="tp-contact-line"><Globe size={16} aria-hidden="true" />Profil dans la communauté</Link>
              {details.contactEmail ? <a href={`mailto:${details.contactEmail}`} className="tp-contact-line"><Mail size={16} aria-hidden="true" />{details.contactEmail}</a> : null}
              {details.contactUrl ? <a href={details.contactUrl} className="tp-contact-line" rel="noopener noreferrer nofollow" target="_blank"><ExternalLink size={16} aria-hidden="true" />{linkLabel(details.contactUrl)}</a> : null}
              {!signedIn ? <p className="market-muted">Certains moyens de contact sont réservés aux membres connectés.</p> : null}
              {hasContact && !mine ? <p className="market-muted">Ce contact est hors de TY Space : ne partagez jamais un mot de passe ni un code reçu par SMS.</p> : null}
            </div>

            {details.links.length > 0 ? (
              <div className="tp-links">
                <p className="tp-label">Ailleurs sur le web</p>
                <ul>
                  {details.links.map((link) => (
                    <li key={link}><a href={link} rel="noopener noreferrer nofollow" target="_blank">{linkLabel(link)}<ExternalLink size={13} aria-hidden="true" /></a></li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <div className="tp-side-tools">
            {!mine && signedIn ? <BlockButton userId={person.userId} blocked={blocked} path={path} /> : null}
            <ReportButton targetType="talent" targetId={person.userId} path={path} />
          </div>
        </aside>
      </div>
    </article>
  );
}
