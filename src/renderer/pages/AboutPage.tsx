import React from 'react';
import { Shield, Scale } from 'lucide-react';
import { APP_BRANDING } from '../../shared/branding';

export const AboutPage: React.FC = () => {
  return (
    <div className="h-full min-h-0 space-y-6 overflow-y-auto pr-1">
      <div className="flex items-center gap-3.5">
        <img
          src={APP_BRANDING.logoPath}
          alt={`${APP_BRANDING.appName} logo`}
          className="h-12 w-12 shrink-0 rounded-xl object-contain shadow-sm"
        />
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            About {APP_BRANDING.editionTitle}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Version {APP_BRANDING.version} (x64 Windows Desktop Architecture) · Built-in Media Engine
          </p>
        </div>
      </div>

      {/* Security & Architecture Guarantees */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-sky-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Desktop Security Posture
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <li>
              1. <strong>Renderer Isolation</strong>: Configured with <code className="font-mono">contextIsolation: true</code>, <code className="font-mono">nodeIntegration: false</code>, and strict Content Security Policy headers.
            </li>
            <li>
              2. <strong>Safe Process Execution</strong>: Internal media engine processes are bundled during build and invoked exclusively via typed argument arrays with <code className="font-mono">shell: false</code>.
            </li>
            <li>
              3. <strong>Network Protection</strong>: Blocks private IPv4/IPv6 ranges, loopback addresses, cloud metadata endpoints, and DNS rebinding on redirects.
            </li>
            <li>
              4. <strong>Windows Filesystem Hardening</strong>: Sanitizes reserved device names, strips forbidden characters, prevents path traversal, and verifies disk space prior to transfer.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-sky-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Notices & Supported Scope
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <p>
              <strong>Supported Scope & Limitations</strong>: Extraction depends on source availability, public access permissions, and third-party platform changes. DRM-encrypted streams, subscription paywalls, and authenticated private videos are not supported.
            </p>
            <p>
              <strong>Bundled Components</strong>: Media processing components are packaged internally at build time and are not required to be installed separately by the user.
            </p>
            <p>
              <strong>Third-Party Licenses</strong>: Full open-source license texts are included inside the packaged application&apos;s license notices file.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
