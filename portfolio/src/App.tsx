import { useEffect } from 'react';
import { useContent } from './content';
import { Footer, Hero, Hire, Milestones, Navbar, PixelLine, Principles, Quote, Research, Toolbox, Work } from './components/Sections';

export default function App() {
  const { data, error } = useContent();

  useEffect(() => {
    if (data) document.title = `${data.profile.name}`;
  }, [data]);

  if (error)
    return (
      <main className="wrap section">
        <p className="mono label">Content failed to load</p>
        <p className="mt-3">{error}</p>
      </main>
    );
  if (!data) return <main className="min-h-screen" aria-busy="true" />;

  const { profile, contact, projects, skills, principles, milestones } = data;
  return (
    <>
      <a href="#work" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] mono">
        Skip to content
      </a>
      <Navbar profile={profile} />
      <main>
        <Hero profile={profile} />
        <PixelLine />
        <Work projects={projects} />
        <Research profile={profile} />
        <Toolbox skills={skills} />
        <Principles principles={principles} />
        <Milestones milestones={milestones} />
        <Quote profile={profile} />
        <Hire contact={contact} resumeUrl={profile.resumeUrl} />
      </main>
      <Footer profile={profile} contact={contact} />
    </>
  );
}
