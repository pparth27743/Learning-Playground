import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Outbound from "./pages/Outbound";
import Inbound from "./pages/Inbound";
import Subscriptions from "./pages/Subscriptions";
import Realtime from "./pages/Realtime";
import Websockets from "./pages/Websockets";
import SSO from "./pages/SSO";
import OAuth from "./pages/OAuth";
import OIDC from "./pages/OIDC";
import SAML from "./pages/SAML";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="outbound" element={<Outbound />} />
        <Route path="inbound" element={<Inbound />} />
        <Route path="subscriptions" element={<Subscriptions />} />
        <Route path="realtime" element={<Realtime />} />
        <Route path="websockets" element={<Websockets />} />
        <Route path="sso" element={<SSO />} />
        <Route path="oauth" element={<OAuth />} />
        <Route path="oidc" element={<OIDC />} />
        <Route path="saml" element={<SAML />} />
      </Route>
    </Routes>
  );
}
