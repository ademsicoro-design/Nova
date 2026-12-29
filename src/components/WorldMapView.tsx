import React, { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldData from 'world-atlas/countries-110m.json';
import { Calendar, Globe2, MapPin, Plus, Search, ShieldCheck, Users, X } from 'lucide-react';
import { COUNTRIES, REGIONS, getCountryByCode, getCountryByIsoNum, getCountryName } from '../lib/countries';
import { createCommunity, isCommunityMember, toggleCommunityMember } from '../lib/novaService';
import { formatCompactCount } from '../lib/media';
import { t } from '../lib/i18n';
import type { Community, CommunityCategory, Language, Post, UserPublic } from '../types/nova';

interface WorldMapViewProps {
  lang: Language;
  currentUser: UserPublic;
  posts: Post[];
  communities: Community[];
  onRefresh: () => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: CommunityCategory[] = [
  'culture',
  'art',
  'tech',
  'sports',
  'music',
  'education',
  'travel',
  'food',
];

export const WorldMapView: React.FC<WorldMapViewProps> = ({
  lang,
  currentUser,
  posts,
  communities,
  onRefresh,
  onToast,
}) => {
  const [regionId, setRegionId] = useState<(typeof REGIONS)[number]['id']>('all');
  const [selectedCode, setSelectedCode] = useState<string>(currentUser.country && getCountryByCode(currentUser.country) ? currentUser.country : 'DZ');
  const [searchTerm, setSearchTerm] = useState('');
  const [joinedMap, setJoinedMap] = useState<Record<string, boolean>>({});
  const [showCreate, setShowCreate] = useState(false);

  // Create community / event modal fields
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newKind, setNewKind] = useState<'community' | 'event'>('community');
  const [newCategory, setNewCategory] = useState<CommunityCategory>('culture');
  const [newCity, setNewCity] = useState('');
  const [newDate, setNewDate] = useState('');
  const [busy, setBusy] = useState(false);

  const region = REGIONS.find((r) => r.id === regionId) || REGIONS[0];
  const selectedCountry = getCountryByCode(selectedCode) || COUNTRIES[0];

  const { features, pathGen, projection } = useMemo(() => {
    const topo = worldData as unknown as Topology<{ countries: GeometryCollection }>;
    const geo = feature(topo, topo.objects.countries);
    const proj = geoNaturalEarth1()
      .center(region.center)
      .scale(region.scale)
      .translate([420, 230]);
    return {
      features: geo.features,
      pathGen: geoPath(proj),
      projection: proj,
    };
  }, [region]);

  const searchMatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return COUNTRIES.filter(
      (c) =>
        c.name.ar.includes(q) ||
        c.name.en.toLowerCase().includes(q) ||
        c.name.fr.toLowerCase().includes(q) ||
        c.cities.some((city) => city.toLowerCase().includes(q))
    );
  }, [searchTerm]);

  const countryCommunities = communities.filter((c) => c.country === selectedCode);
  const countryPosts = posts.filter((p) => p.country === selectedCode || p.country === 'GLOBAL').slice(0, 8);

  const postsCountByCountry = useMemo(() => {
    const map: Record<string, number> = {};
    posts.forEach((p) => {
      map[p.country] = (map[p.country] || 0) + 1;
    });
    communities.forEach((c) => {
      map[c.country] = (map[c.country] || 0) + 1;
    });
    return map;
  }, [posts, communities]);

  const handleToggleJoin = async (com: Community) => {
    try {
      let isJoined = joinedMap[com.id];
      if (isJoined === undefined) {
        isJoined = await isCommunityMember(com.id, currentUser.uid);
      }
      const next = await toggleCommunityMember(com.id, currentUser.uid, isJoined);
      setJoinedMap((prev) => ({ ...prev, [com.id]: next }));
      onRefresh();
    } catch {
      onToast(lang === 'ar' ? 'تعذّر تحديث العضوية' : 'Could not update membership');
    }
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      await createCommunity({
        creator: currentUser,
        name: newName,
        description: newDesc,
        country: selectedCode,
        city: newCity,
        category: newCategory,
        kind: newKind,
        eventDate: newKind === 'event' ? newDate : '',
        coverColor: newKind === 'event' ? '#B91C1C' : '#DC2626',
      });
      setNewName('');
      setNewDesc('');
      setNewCity('');
      setNewDate('');
      setShowCreate(false);
      onRefresh();
      onToast(lang === 'ar' ? 'تم الإنشاء بنجاح' : 'Created successfully');
    } catch {
      onToast(lang === 'ar' ? 'تعذّر الإنشاء، حاول مرة أخرى' : 'Could not create community');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Privacy & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <Globe2 className="w-6 h-6 text-red-600" />
            <span>{t(lang, 'worldTitle')}</span>
          </h2>
          <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-red-600 shrink-0" />
            <span>{t(lang, 'worldPrivacyNotice')}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, 'createCommunity')}</span>
        </button>
      </div>

      {/* Search + Region Jump Controls */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative md:w-72 shrink-0">
          <Search className="w-4 h-4 text-zinc-400 absolute top-3 start-3.5 pointer-events-none" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSearchTerm('');
            }}
            placeholder={t(lang, 'searchCountryCity')}
            className="w-full h-10 ps-10 pe-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:border-red-600"
          />
          {searchMatches.length > 0 && (
            <div className="absolute top-11 start-0 end-0 z-20 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg max-h-56 overflow-y-auto">
              {searchMatches.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setSelectedCode(c.code);
                    setRegionId(c.region === 'oceania' ? 'all' : c.region);
                    setSearchTerm('');
                  }}
                  className="w-full text-start px-3.5 py-2.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-between"
                >
                  <span className="font-medium">{c.name[lang]}</span>
                  <span className="text-xs text-zinc-500">{c.cities.slice(0, 2).join(', ')}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRegionId(r.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors border ${
                regionId === r.id
                  ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-red-600/60'
              }`}
            >
              {r.label[lang]}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Vector World Map */}
      <div className="rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 relative">
        <svg
          viewBox="0 0 840 460"
          className="w-full h-[300px] sm:h-[380px] lg:h-[420px] block select-none"
          role="img"
          aria-label={t(lang, 'worldTitle')}
        >
          <rect width="840" height="460" fill="#09090B" />
          {/* Subtle graticule lines */}
          <g stroke="rgba(255,255,255,0.04)" strokeWidth="1">
            {[115, 230, 345].map((y) => (
              <line key={y} x1="0" y1={y} x2="840" y2={y} />
            ))}
            {[210, 420, 630].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="460" />
            ))}
          </g>

          {/* Landmass polygons */}
          <g>
            {features.map((f, idx) => {
              const matched = getCountryByIsoNum(String(f.id ?? ''));
              const isSelected = matched?.code === selectedCode;
              const hasActivity = matched ? (postsCountByCountry[matched.code] || 0) > 0 : false;
              const d = pathGen(f) || '';
              return (
                <path
                  key={f.id ?? idx}
                  d={d}
                  onClick={() => matched && setSelectedCode(matched.code)}
                  className={`transition-colors duration-150 ${matched ? 'cursor-pointer' : ''}`}
                  fill={
                    isSelected
                      ? '#DC2626'
                      : hasActivity
                        ? '#3F1D21'
                        : '#1C1C21'
                  }
                  stroke={isSelected ? '#FCA5A5' : '#2E2E36'}
                  strokeWidth={isSelected ? 1.1 : 0.6}
                />
              );
            })}
          </g>

          {/* City/Country Hubs */}
          <g>
            {COUNTRIES.map((c) => {
              const pt = projection(c.coords);
              if (!pt || pt[0] < 0 || pt[0] > 840 || pt[1] < 0 || pt[1] > 460) return null;
              const isSelected = c.code === selectedCode;
              const activity = postsCountByCountry[c.code] || 0;
              return (
                <g
                  key={c.code}
                  transform={`translate(${pt[0]}, ${pt[1]})`}
                  className="cursor-pointer"
                  onClick={() => setSelectedCode(c.code)}
                >
                  <title>{c.name[lang]}</title>
                  {isSelected && (
                    <circle r="13" fill="rgba(220,38,38,0.28)" stroke="#EF4444" strokeWidth="1" />
                  )}
                  <circle
                    r={isSelected ? 5.5 : activity > 0 ? 4.5 : 3}
                    fill={isSelected ? '#FFFFFF' : activity > 0 ? '#EF4444' : '#A1A1AA'}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom overlay caption with selected country */}
        <div className="absolute bottom-3 start-3 end-3 flex items-center justify-between gap-2 pointer-events-none">
          <div className="px-3.5 py-2 rounded-xl bg-zinc-950/85 backdrop-blur-sm border border-zinc-800 text-white pointer-events-auto">
            <div className="flex items-center gap-2 text-sm font-bold">
              <MapPin className="w-4 h-4 text-red-500" />
              <span>{selectedCountry.name[lang]}</span>
              <span className="text-xs font-normal text-zinc-400">· {selectedCountry.code}</span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-zinc-950/85 backdrop-blur-sm border border-zinc-800 text-[11px] text-zinc-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-white" />
              {lang === 'ar' ? 'الدولة المحددة' : lang === 'fr' ? 'Sélectionné' : 'Selected'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              {lang === 'ar' ? 'نشاط عام' : lang === 'fr' ? 'Activité' : 'Active'}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Country Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {COUNTRIES.map((c) => (
          <button
            key={c.code}
            type="button"
            onClick={() => setSelectedCode(c.code)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              selectedCode === c.code
                ? 'bg-red-600 text-white'
                : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            {c.name[lang]}
          </button>
        ))}
      </div>

      {/* Selected Country Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Culture & Communities */}
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="font-bold text-base">{selectedCountry.name[lang]}</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">{selectedCountry.cultureNote[lang]}</p>
            <p className="text-xs text-zinc-400 pt-1">
              {selectedCountry.cities.join(' · ')}
            </p>
          </div>

          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <Users className="w-4 h-4 text-red-600" />
              <span>{t(lang, 'communities')} & {t(lang, 'events')} ({countryCommunities.length})</span>
            </h4>
            {countryCommunities.length === 0 ? (
              <p className="text-xs text-zinc-500">{t(lang, 'noCommunitiesYet')}</p>
            ) : (
              countryCommunities.map((com) => (
                <div
                  key={com.id}
                  className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <span className="font-semibold text-red-600">
                        {com.kind === 'event' ? t(lang, 'events') : t(lang, 'communities')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{com.category}</span>
                      {com.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{com.city}</span>
                        </>
                      )}
                    </div>
                    <p className="font-bold text-sm truncate">{com.name}</p>
                    <p className="text-xs text-zinc-500 line-clamp-2">{com.description}</p>
                    <div className="flex items-center gap-3 text-xs text-zinc-400 pt-1 tabular-nums">
                      <span>{formatCompactCount(com.membersCount)} {t(lang, 'members')}</span>
                      {com.eventDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {com.eventDate}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleJoin(com)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                      joinedMap[com.id]
                        ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
                        : 'bg-red-600 text-white hover:bg-red-700'
                    }`}
                  >
                    {joinedMap[com.id] ? t(lang, 'joined') : t(lang, 'join')}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Public Posts from Country */}
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
          <h4 className="font-semibold text-sm">
            {t(lang, 'postsInCountry')} · {selectedCountry.name[lang]}
          </h4>
          {countryPosts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">{t(lang, 'noPostsYet')}</p>
          ) : (
            <div className="space-y-3">
              {countryPosts.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">{p.authorName}</span>
                    <span>{getCountryName(p.country, lang)}</span>
                  </div>
                  <p className="text-sm line-clamp-3">{p.content}</p>
                  {p.mediaUrl && p.mediaType === 'image' && (
                    <img
                      src={p.mediaUrl}
                      alt=""
                      className="w-full h-36 object-cover rounded-lg"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Community / Event Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateCommunity}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold">{t(lang, 'createCommunity')} ({selectedCountry.name[lang]})</h3>
              <button
                type="button"
                aria-label={t(lang, 'close')}
                onClick={() => setShowCreate(false)}
                className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
              <button type="button" onClick={() => setNewKind('community')} className={`py-1.5 text-xs font-semibold rounded-lg ${newKind === 'community' ? 'bg-red-600 text-white' : 'text-zinc-500'}`}>
                {t(lang, 'communities')}
              </button>
              <button type="button" onClick={() => setNewKind('event')} className={`py-1.5 text-xs font-semibold rounded-lg ${newKind === 'event' ? 'bg-red-600 text-white' : 'text-zinc-500'}`}>
                {t(lang, 'events')}
              </button>
            </div>

            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={80}
              placeholder={lang === 'ar' ? 'اسم المجتمع أو الحدث' : 'Community or event name'}
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:border-red-600"
            />
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder={lang === 'ar' ? 'وصف مختصر' : 'Short description'}
              className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:border-red-600"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as CommunityCategory)}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <input
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder={t(lang, 'cityOptional')}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
              />
            </div>
            {newKind === 'event' && (
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
            >
              {busy ? t(lang, 'loading') : t(lang, 'publish')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
