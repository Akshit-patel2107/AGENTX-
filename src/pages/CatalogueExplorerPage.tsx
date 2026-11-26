import React, { useMemo, useState } from 'react';
import { LayoutGrid, List, Search, X } from 'lucide-react';
import { analyzeCatalogueQuality } from '../engine/catalogue';
import { ProductItem } from '../engine/types';
import { EmptyState, Panel, ResilientProductImage } from '../components/UiPrimitives';

interface CatalogueExplorerPageProps {
  products: ProductItem[];
}

type SortMode = 'default' | 'price-asc' | 'price-desc' | 'rating-desc' | 'name-asc';

export const CatalogueExplorerPage: React.FC<CatalogueExplorerPageProps> = ({ products }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [colour, setColour] = useState('ALL');
  const [brand, setBrand] = useState('ALL');
  const [size, setSize] = useState('ALL');
  const [maxPrice, setMaxPrice] = useState(15000);
  const [sortBy, setSortBy] = useState<SortMode>('default');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);

  const quality = useMemo(() => analyzeCatalogueQuality(products), [products]);

  const facets = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category))).sort();
    const cols = Array.from(new Set(products.map((p) => p.colour))).sort();
    const brs = Array.from(new Set(products.map((p) => p.brand))).sort();
    const szs = Array.from(new Set(products.flatMap((p) => p.sizes))).sort();
    return { cats, cols, brs, szs };
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = products.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (colour !== 'ALL' && p.colour !== colour) return false;
      if (brand !== 'ALL' && p.brand !== brand) return false;
      if (size !== 'ALL' && !p.sizes.includes(size)) return false;
      if (p.price > maxPrice) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.brand.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...base].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...base].sort((a, b) => b.price - a.price);
    if (sortBy === 'rating-desc') return [...base].sort((a, b) => b.rating - a.rating);
    if (sortBy === 'name-asc') return [...base].sort((a, b) => a.name.localeCompare(b.name));
    return base;
  }, [products, query, category, colour, brand, size, maxPrice, sortBy]);

  const handleResetFilters = () => {
    setQuery('');
    setCategory('ALL');
    setColour('ALL');
    setBrand('ALL');
    setSize('ALL');
    setMaxPrice(15000);
    setSortBy('default');
  };

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Header */}
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
            Catalogue Explorer
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-0.5">
            Searchable commerce inventory powering the AgentX candidate filter, with live attribute
            coverage diagnostics.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono-tech text-[#9FB0C6] tabular-nums">
            {filtered.length} / {products.length} indexed SKUs
          </span>
          <div className="flex items-center gap-1 p-1 rounded-[10px] bg-[#0B0F15] border border-[#202A38]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`p-1.5 rounded-[7px] transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#151D28] text-[#49D5E6]'
                  : 'text-[#6F8098] hover:text-[#EDF3FC]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              aria-pressed={viewMode === 'table'}
              className={`p-1.5 rounded-[7px] transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#151D28] text-[#49D5E6]'
                  : 'text-[#6F8098] hover:text-[#EDF3FC]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Catalogue Quality Diagnostics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Products', val: String(quality.totalProducts), tone: 'text-[#EDF3FC]' },
          { label: 'Categories', val: String(quality.categories.length), tone: 'text-[#49D5E6]' },
          { label: 'Unique Brands', val: String(quality.uniqueBrands), tone: 'text-[#EDF3FC]' },
          {
            label: 'Missing Fields',
            val: String(quality.missingFieldCount),
            tone: quality.missingFieldCount > 0 ? 'text-[#E8B45A]' : 'text-[#36C994]'
          },
          {
            label: 'Duplicate SKUs',
            val: String(quality.duplicateSkuCount),
            tone: quality.duplicateSkuCount === 0 ? 'text-[#36C994]' : 'text-[#F16D78]'
          },
          {
            label: 'Invalid Prices',
            val: String(quality.invalidPriceCount),
            tone: quality.invalidPriceCount === 0 ? 'text-[#36C994]' : 'text-[#F16D78]'
          }
        ].map((q) => (
          <div
            key={q.label}
            className="rounded-[14px] border border-[#202A38] bg-[#111720] p-3.5 hover:border-[#283445] transition-colors"
          >
            <div className="text-[11px] text-[#6F8098]">{q.label}</div>
            <div className={`mt-1.5 text-[22px] leading-none font-mono-tech font-semibold tabular-nums ${q.tone}`}>
              {q.val}
            </div>
          </div>
        ))}
      </div>

      {/* Attribute Coverage Strip */}
      <Panel
        title="Catalogue Attribute Coverage"
        subtitle="Verified completeness across searchable product attributes"
      >
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
          {quality.attributeCoverage.map((cov) => (
            <div key={cov.attribute} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9FB0C6]">{cov.attribute}</span>
                <span className="font-mono-tech text-[#EDF3FC] tabular-nums">{cov.pct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#0B0F15] overflow-hidden border border-[#202A38]">
                <div
                  className={cov.pct === 100 ? 'h-full bg-[#36C994]' : 'h-full bg-[#E8B45A]'}
                  style={{ width: `${cov.pct}%` }}
                />
              </div>
              <div className="text-[10.5px] font-mono-tech text-[#6F8098] tabular-nums">
                {cov.covered}/{cov.total} SKUs populated
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Multi-Facet Filters & Sort */}
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
        <div className="lg:col-span-2">
          <label htmlFor="cat-search" className="block text-[11px] text-[#6F8098] mb-1.5">
            Search SKU, Name, or Tag
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6F8098] absolute left-3 top-2.5" />
            <input
              id="cat-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Nike, waterproof, RS-NK..."
              className="w-full rounded-[10px] border border-[#283445] bg-[#0B0F15] pl-8 pr-3 py-2 text-xs text-[#EDF3FC] placeholder:text-[#495668] focus:border-[#49D5E6] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cat-filter-cat" className="block text-[11px] text-[#6F8098] mb-1.5">
            Category
          </label>
          <select
            id="cat-filter-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-[10px] border border-[#283445] bg-[#0B0F15] px-2.5 py-2 text-xs text-[#EDF3FC] focus:border-[#49D5E6] focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {facets.cats.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="cat-filter-brand" className="block text-[11px] text-[#6F8098] mb-1.5">
            Brand
          </label>
          <select
            id="cat-filter-brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="w-full rounded-[10px] border border-[#283445] bg-[#0B0F15] px-2.5 py-2 text-xs text-[#EDF3FC] focus:border-[#49D5E6] focus:outline-none"
          >
            <option value="ALL">All Brands</option>
            {facets.brs.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="cat-filter-col" className="block text-[11px] text-[#6F8098] mb-1.5">
            Colour & Size
          </label>
          <div className="flex gap-1.5">
            <select
              id="cat-filter-col"
              aria-label="Filter by colour"
              value={colour}
              onChange={(e) => setColour(e.target.value)}
              className="w-1/2 rounded-[10px] border border-[#283445] bg-[#0B0F15] px-2 py-2 text-xs text-[#EDF3FC]"
            >
              <option value="ALL">Colour</option>
              {facets.cols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by size"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="w-1/2 rounded-[10px] border border-[#283445] bg-[#0B0F15] px-2 py-2 text-xs text-[#EDF3FC]"
            >
              <option value="ALL">Size</option>
              {facets.szs.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="cat-sort" className="block text-[11px] text-[#6F8098] mb-1.5">
            Sort Order
          </label>
          <select
            id="cat-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="w-full rounded-[10px] border border-[#283445] bg-[#0B0F15] px-2.5 py-2 text-xs text-[#EDF3FC] focus:border-[#49D5E6] focus:outline-none"
          >
            <option value="default">Index Order</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating-desc">Highest Rated</option>
            <option value="name-asc">Name A–Z</option>
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-[#6F8098] mb-1.5">
            <label htmlFor="cat-max-price">Max Price</label>
            <span className="font-mono-tech text-[#EDF3FC] tabular-nums">
              ₹{maxPrice.toLocaleString('en-IN')}
            </span>
          </div>
          <input
            id="cat-max-price"
            type="range"
            min={800}
            max={15000}
            step={200}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="w-full accent-[#49D5E6]"
          />
        </div>
      </div>

      {/* Product Grid / Table + Schema Inspector */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No products match current filters"
          description="Try broadening your search query, colour, size, or maximum price ceiling to browse the indexed catalogue."
          actionLabel="Reset All Filters"
          onAction={handleResetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {viewMode === 'grid' ? (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                selectedProduct ? 'xl:col-span-8 lg:grid-cols-2' : 'xl:col-span-12 lg:grid-cols-3'
              } gap-3.5`}
            >
              {filtered.map((p) => {
                const isSel = selectedProduct?.id === p.id;
                const hasWarning = p.sizes.length === 0 || p.tags.length === 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className={`text-left rounded-[14px] border p-3.5 flex gap-3.5 transition-all duration-150 ${
                      isSel
                        ? 'border-[#49D5E6]/70 bg-[#153740]/25'
                        : 'border-[#202A38] bg-[#111720] hover:border-[#283445]'
                    }`}
                  >
                    <ResilientProductImage
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-20 h-16 rounded-[10px] border border-[#202A38] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-[13px] font-medium text-[#EDF3FC] truncate">
                          {p.name}
                        </div>
                        <span className="text-xs font-mono-tech font-semibold text-[#EDF3FC] tabular-nums shrink-0">
                          ₹{p.price.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="mt-1 text-[11.5px] text-[#9FB0C6] truncate">
                        {p.brand} · {p.category} · {p.colour}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10.5px] font-mono-tech text-[#6F8098]">
                        <span>{p.sku}</span>
                        <span className={hasWarning ? 'text-[#E8B45A]' : 'text-[#36C994]'}>
                          {hasWarning ? 'Partial schema' : `★ ${p.rating.toFixed(1)}`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <Panel
              className={selectedProduct ? 'xl:col-span-8' : 'xl:col-span-12'}
              noPadding
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#202A38] text-[#6F8098] font-mono-tech uppercase text-[10.5px]">
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-3 font-medium">Brand</th>
                      <th className="py-3 px-3 font-medium">Category</th>
                      <th className="py-3 px-3 font-medium">Colour</th>
                      <th className="py-3 px-3 font-medium">Sizes</th>
                      <th className="py-3 px-4 text-right font-medium">Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#202A38]">
                    {filtered.map((p) => {
                      const isSel = selectedProduct?.id === p.id;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedProduct(p)}
                          className={`cursor-pointer transition-colors ${
                            isSel ? 'bg-[#153740]/30' : 'hover:bg-[#151D28]/60'
                          }`}
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-3">
                              <ResilientProductImage
                                src={p.imageUrl}
                                alt={p.name}
                                className="w-10 h-9 rounded-[6px] border border-[#202A38] shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-medium text-[#EDF3FC] truncate max-w-[240px]">
                                  {p.name}
                                </div>
                                <div className="text-[10.5px] font-mono-tech text-[#6F8098]">
                                  {p.sku}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[#9FB0C6] whitespace-nowrap">{p.brand}</td>
                          <td className="py-2.5 px-3 text-[#9FB0C6] whitespace-nowrap">{p.category}</td>
                          <td className="py-2.5 px-3 text-[#9FB0C6] whitespace-nowrap">{p.colour}</td>
                          <td className="py-2.5 px-3 font-mono-tech text-[#6F8098] whitespace-nowrap">
                            {p.sizes.length > 0 ? p.sizes.join(', ') : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-tech font-medium text-[#EDF3FC] tabular-nums whitespace-nowrap">
                            ₹{p.price.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {selectedProduct && (
            <Panel
              title="Product Schema Inspector"
              subtitle={selectedProduct.sku}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="p-1.5 rounded-lg text-[#6F8098] hover:text-[#EDF3FC] hover:bg-[#192331] transition-colors"
                  aria-label="Close product inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              }
              className="xl:col-span-4 sticky top-20"
              elevated
            >
              <ResilientProductImage
                src={selectedProduct.imageUrl}
                alt={selectedProduct.name}
                className="w-full h-44 rounded-[12px] border border-[#283445] mb-4"
              />
              <h3 className="text-[15px] font-semibold text-[#EDF3FC]">{selectedProduct.name}</h3>
              <p className="mt-1.5 text-xs text-[#9FB0C6] leading-relaxed">
                {selectedProduct.description}
              </p>

              <dl className="mt-4 pt-3.5 border-t border-[#283445] grid grid-cols-2 gap-3 text-xs font-mono-tech">
                <div>
                  <dt className="text-[10px] text-[#6F8098] uppercase">Brand</dt>
                  <dd className="text-[#EDF3FC] mt-0.5">{selectedProduct.brand}</dd>
                </div>
                <div>
                  <dt className="text-[10px] text-[#6F8098] uppercase">Category</dt>
                  <dd className="text-[#EDF3FC] mt-0.5">{selectedProduct.category}</dd>
                </div>
                <div>
                  <dt className="text-[10px] text-[#6F8098] uppercase">Colour</dt>
                  <dd className="text-[#EDF3FC] mt-0.5">{selectedProduct.colour}</dd>
                </div>
                <div>
                  <dt className="text-[10px] text-[#6F8098] uppercase">Price</dt>
                  <dd className="text-[#49D5E6] mt-0.5 tabular-nums">
                    ₹{selectedProduct.price.toLocaleString('en-IN')}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[10px] text-[#6F8098] uppercase">Available Sizes</dt>
                  <dd className="text-[#EDF3FC] mt-0.5">
                    {selectedProduct.sizes.length > 0 ? (
                      selectedProduct.sizes.join(' · ')
                    ) : (
                      <span className="text-[#E8B45A]">Missing size metadata</span>
                    )}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[10px] text-[#6F8098] uppercase">Semantic Traits</dt>
                  <dd className="text-[#9FB0C6] mt-0.5">
                    {selectedProduct.tags.length > 0 ? (
                      selectedProduct.tags.join(' · ')
                    ) : (
                      <span className="text-[#E8B45A]">No tags indexed</span>
                    )}
                  </dd>
                </div>
              </dl>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
};
