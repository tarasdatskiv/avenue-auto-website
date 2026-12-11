import Header from './components/Header/Header'
import Footer from './components/Footer/Footer'
import ScrollToTop from './components/ScrollToTop/ScrollToTop.jsx'
import CatalogPage from './pages/CatalogPage/CatalogPage.jsx'
import { Routes, Route } from 'react-router'
import AboutPage from './pages/AboutPage/AboutPage.jsx'
import ServicesPage from './pages/ServicesPage/ServicesPage.jsx'
import ContactsPage from './pages/ContactsPage/ContactsPage.jsx'
import PrivacyPolicyPage from './pages/PrivacyPolicyPage/PrivacyPolicy.jsx'
import TermsOfUsePage from './pages/TermsOfUsePage/TermsOfUsePage.jsx'
import AdminPage from './pages/AdminPage/AdminPage.jsx'
import CarPage from './pages/CarPage/CarPage.jsx'

function App() {
  return (
    <>
      <ScrollToTop />
      <Header />
      <Routes>
        <Route path='/' element={<CatalogPage/>}/>
        <Route path='About' element={<AboutPage/>}/>
        <Route path='Services' element={<ServicesPage/>}/>
        <Route path='Contacts' element={<ContactsPage/>}/>
        <Route path='PrivacyPolicy' element={<PrivacyPolicyPage/>}/>
        <Route path='Terms' element={<TermsOfUsePage/>}/>
        <Route path='cars/:id' element={<CarPage/>}/>
        {/* Панель керування: лише за посиланням /admin/<ADMIN_KEY з .env> */}
        <Route path='admin/:key' element={<AdminPage/>}/>
      </Routes>
      <Footer />
    </>
  )
}

export default App
