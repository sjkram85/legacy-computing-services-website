const UPSTREAM_ORIGIN = "https://timeless-crm-website.vercel.app";

export default {
  async fetch(request) {
    const incomingUrl = new URL(request.url);
    if (
      incomingUrl.pathname !== "/crm" &&
      !incomingUrl.pathname.startsWith("/crm/")
    ) {
      return fetch(request);
    }

    const targetUrl = new URL(
      incomingUrl.pathname + incomingUrl.search,
      UPSTREAM_ORIGIN
    );

    const forwardHeaders = new Headers(request.headers);
    forwardHeaders.delete("host");
    forwardHeaders.delete("cf-connecting-ip");
    forwardHeaders.delete("cf-ipcountry");
    forwardHeaders.delete("cf-ray");
    forwardHeaders.delete("cf-visitor");
    forwardHeaders.set("x-forwarded-host", incomingUrl.host);
    forwardHeaders.set("x-forwarded-proto", "https");

    const upstreamResponse = await fetch(targetUrl.toString(), {
      method: request.method,
      headers: forwardHeaders,
      body:
        request.method === "GET" || request.method === "HEAD"
          ? undefined
          : request.body,
      redirect: "manual",
    });

    const responseHeaders = new Headers(upstreamResponse.headers);
    const location = responseHeaders.get("location");
    if (location && location.startsWith(UPSTREAM_ORIGIN)) {
      responseHeaders.set(
        "location",
        location.replace(UPSTREAM_ORIGIN, incomingUrl.origin)
      );
    }

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  },
};
