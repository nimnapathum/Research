import { Route, Routes } from 'react-router';
import Layout from './components/Layout';
import About from './pages/About';
import Contact from './pages/Contact';
import Events from './pages/Events';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import Now from './pages/Now';
import Project from './pages/Project';
import Research from './pages/Research';
import Work from './pages/Work';
import Writing from './pages/Writing';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="work" element={<Work />} />
        <Route path="work/:slug" element={<Project />} />
        <Route path="research" element={<Research />} />
        <Route path="events" element={<Events />} />
        <Route path="writing" element={<Writing />} />
        <Route path="now" element={<Now />} />
        <Route path="contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
