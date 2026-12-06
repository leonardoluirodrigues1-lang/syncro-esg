import { lazy, Suspense, useEffect, type ReactElement } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { lerToken } from "./api";
import Layout from "./components/Layout";
import Acoes from "./pages/Acoes";
import Cadastro from "./pages/Cadastro";
import Configuracoes from "./pages/Configuracoes";
import CreditoVerde from "./pages/CreditoVerde";
import Diagnostico from "./pages/Diagnostico";
import Login from "./pages/Login";
import Metas from "./pages/Metas";
import Painel from "./pages/Painel";
import RelatorioPublico from "./pages/RelatorioPublico";
import Relatorio from "./pages/Relatorio";

// A landing vem num chunk separado: o CSS e as fontes dela não pesam nas telas internas.
const Landing = lazy(() => import("./pages/Landing"));
const Privacidade = lazy(() => import("./pages/Privacidade"));

function AreaLogada() {
  return lerToken() ? <Layout /> : <Navigate to="/login" replace />;
}

// Login e cadastro: quem já está logado vai direto para o painel.
function SoDeslogado({ children }: { children: ReactElement }) {
  return lerToken() ? <Navigate to="/painel" replace /> : children;
}

export default function App() {
  const { pathname } = useLocation();

  // Ao trocar de rota, a nova página começa do topo.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <SoDeslogado>
            <Login />
          </SoDeslogado>
        }
      />
      <Route
        path="/cadastro"
        element={
          <SoDeslogado>
            <Cadastro />
          </SoDeslogado>
        }
      />
      <Route
        path="/privacidade"
        element={
          <Suspense fallback={null}>
            <Privacidade />
          </Suspense>
        }
      />
      <Route path="/r/:token" element={<RelatorioPublico />} />
      {/* A landing fica sempre em "/", logado ou não. */}
      <Route
        path="/"
        element={
          <Suspense fallback={null}>
            <Landing />
          </Suspense>
        }
      />
      <Route element={<AreaLogada />}>
        <Route path="/painel" element={<Painel />} />
        <Route path="/diagnostico" element={<Diagnostico />} />
        <Route path="/acoes" element={<Acoes />} />
        <Route path="/metas" element={<Metas />} />
        <Route path="/relatorio" element={<Relatorio />} />
        <Route path="/credito-verde" element={<CreditoVerde />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
