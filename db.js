const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Load environment variables
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

let supabase = null;
const localDbPath = path.join(__dirname, 'data', 'local_db.json');

// Curated Seed Data
const seedAssets = [
  {
    id: "seed-1",
    title: "Japandi Boucle Lounge Chair",
    category: "Chair",
    style: "Japandi",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/japandi-chair",
    thumbnail_url: "/images/seed/japandi_chair.png",
    tags: ["chair", "japandi", "lounge", "boucle", "oak", "beige", "armchair"],
    polygon_count: 12500,
    license: "CC-BY",
    is_free: true
  },
  {
    id: "seed-2",
    title: "Scandinavian Oak Dining Table",
    category: "Table",
    style: "Scandinavian",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/scandi-dining-table",
    thumbnail_url: "/images/seed/scandi_table.png",
    tags: ["table", "scandinavian", "oak", "wood", "dining", "minimalist"],
    polygon_count: 9800,
    license: "CC-BY-NC",
    is_free: true
  },
  {
    id: "seed-3",
    title: "Modern Brass Floor Lamp",
    category: "Lighting",
    style: "Modern",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/modern-floor-lamp",
    thumbnail_url: "/images/seed/modern_lamp.png",
    tags: ["lighting", "lamp", "floor", "brass", "gold", "modern", "glow"],
    polygon_count: 5400,
    license: "CC-BY",
    is_free: true
  },
  {
    id: "seed-4",
    title: "Bohemian Textured Diamond Rug",
    category: "Rug",
    style: "Bohemian",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/boho-shag-rug",
    thumbnail_url: "/images/seed/boho_rug.png",
    tags: ["rug", "bohemian", "shag", "diamond", "cream", "carpet", "wool"],
    polygon_count: 18000,
    license: "CC-BY-ND",
    is_free: true
  },
  {
    id: "seed-5",
    title: "Minimalist Linen Sofa",
    category: "Sofa",
    style: "Japandi",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/minimalist-linen-sofa",
    thumbnail_url: null, // Will use CSS styling/fallback
    tags: ["sofa", "couch", "linen", "living room", "beige", "cosy", "japandi"],
    polygon_count: 28400,
    license: "CC-BY",
    is_free: true
  },
  {
    id: "seed-6",
    title: "Industrial Metal Bookshelf",
    category: "Storage",
    style: "Industrial",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/industrial-bookshelf",
    thumbnail_url: null,
    tags: ["storage", "bookshelf", "shelf", "industrial", "metal", "iron", "wood"],
    polygon_count: 14200,
    license: "CC-BY-NC-SA",
    is_free: true
  },
  {
    id: "seed-7",
    title: "Mid-Century Walnut Credenza",
    category: "Storage",
    style: "Mid-Century",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/mid-century-credenza",
    thumbnail_url: null,
    tags: ["storage", "sideboard", "credenza", "cabinet", "walnut", "mid-century", "retro"],
    polygon_count: 21500,
    license: "CC-BY",
    is_free: true
  },
  {
    id: "seed-8",
    title: "Luxury Marble Coffee Table",
    category: "Table",
    style: "Luxury",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/luxury-marble-table",
    thumbnail_url: null,
    tags: ["table", "coffee table", "marble", "gold", "brass", "luxury", "living room"],
    polygon_count: 34000,
    license: "Standard Commercial",
    is_free: false
  },
  {
    id: "seed-9",
    title: "Velvet Tuxedo Chesterfield Sofa",
    category: "Sofa",
    style: "Luxury",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/chesterfield-sofa",
    thumbnail_url: null,
    tags: ["sofa", "chesterfield", "velvet", "green", "luxury", "tufted", "couch"],
    polygon_count: 46800,
    license: "Standard Commercial",
    is_free: false
  },
  {
    id: "seed-10",
    title: "Industrial Edison Pendant Light",
    category: "Lighting",
    style: "Industrial",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/edison-pendant",
    thumbnail_url: null,
    tags: ["lighting", "pendant", "edison", "hanging lamp", "metal", "wire", "industrial"],
    polygon_count: 7200,
    license: "CC-BY",
    is_free: true
  },
  {
    id: "seed-11",
    title: "Monstera Deliciosa Indoor Plant",
    category: "Plant",
    style: "Modern",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/monstera-pot",
    thumbnail_url: null,
    tags: ["plant", "indoor plant", "monstera", "pot", "green", "foliage", "houseplant"],
    polygon_count: 18900,
    license: "CC-BY",
    is_free: true
  },
  {
    id: "seed-12",
    title: "Aesthetic Ceramic Vase Trio",
    category: "Decor",
    style: "Scandinavian",
    source: "Curated",
    source_url: "https://sketchfab.com/3d-models/ceramic-vases",
    thumbnail_url: null,
    tags: ["decor", "vase", "ceramic", "beige", "pottery", "scandinavian", "minimalist"],
    polygon_count: 11000,
    license: "CC-BY",
    is_free: true
  }
];

// Initialize Database Connection
function init() {
  if (SUPABASE_URL && SUPABASE_KEY) {
    console.log("Database: Initializing Supabase client.");
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
    return { mode: 'supabase' };
  } else {
    console.log("Database: No Supabase keys found. Using Local JSON Fallback.");
    
    // Ensure data directory exists
    const dataDir = path.dirname(localDbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Initialize local database if it doesn't exist
    if (!fs.existsSync(localDbPath)) {
      const initialDb = {
        assets: seedAssets,
        projects: [
          {
            id: "default-proj-1",
            user_id: "dev-user-id",
            name: "Japandi Living Room Lounge",
            description: "Warm tones, boucle textures, and natural timber elements for a residential lounge client.",
            room_type: "Living Room",
            created_at: new Date().toISOString()
          }
        ],
        project_assets: [
          {
            project_id: "default-proj-1",
            asset_id: "seed-1",
            notes: "Perfect choice for the fireside reading corner.",
            added_at: new Date().toISOString()
          },
          {
            project_id: "default-proj-1",
            asset_id: "seed-3",
            notes: "Matches the brass accents on the fireplace mantel.",
            added_at: new Date().toISOString()
          }
        ],
        search_cache: []
      };
      fs.writeFileSync(localDbPath, JSON.stringify(initialDb, null, 2), 'utf-8');
      console.log("Database: Created local_db.json with seed assets and default project.");
    }
    return { mode: 'local' };
  }
}

// Local Database Helpers
function readLocalDb() {
  try {
    const raw = fs.readFileSync(localDbPath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error("Database: Error reading local database. Recreating...", err);
    init();
    return { assets: seedAssets, projects: [], project_assets: [], search_cache: [] };
  }
}

function writeLocalDb(data) {
  try {
    fs.writeFileSync(localDbPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error("Database: Error writing to local database.", err);
  }
}

// API methods
const db = {
  mode: () => (supabase ? 'supabase' : 'local'),

  // --- Assets ---
  async getAssets({ category, style, is_free, search, max_polys }) {
    if (supabase) {
      let query = supabase.from('assets').select('*');
      if (category) query = query.eq('category', category);
      if (style) query = query.eq('style', style);
      if (is_free !== undefined) query = query.eq('is_free', is_free);
      if (max_polys !== undefined) query = query.lte('polygon_count', max_polys);
      
      if (search) {
        // Simple search logic for Supabase (uses standard ilike)
        query = query.or(`title.ilike.%${search}%,tags.cs.{${search.toLowerCase()}}`);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    } else {
      const data = readLocalDb();
      let filtered = [...data.assets];

      if (category) {
        filtered = filtered.filter(a => a.category.toLowerCase() === category.toLowerCase());
      }
      if (style) {
        filtered = filtered.filter(a => a.style.toLowerCase() === style.toLowerCase());
      }
      if (is_free !== undefined) {
        filtered = filtered.filter(a => a.is_free === is_free);
      }
      if (max_polys !== undefined) {
        filtered = filtered.filter(a => a.polygon_count <= max_polys);
      }
      if (search) {
        const term = search.toLowerCase();
        filtered = filtered.filter(a => 
          a.title.toLowerCase().includes(term) || 
          a.tags.some(tag => tag.toLowerCase().includes(term))
        );
      }
      return filtered;
    }
  },

  async addAsset(asset) {
    if (supabase) {
      const { data, error } = await supabase.from('assets').insert([asset]).select();
      if (error) throw error;
      return data[0];
    } else {
      const data = readLocalDb();
      // Avoid duplicate asset saves based on title or source_url
      const existing = data.assets.find(a => a.source_url === asset.source_url);
      if (existing) return existing;

      const newAsset = {
        id: asset.id || `asset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        title: asset.title,
        category: asset.category || "Decor",
        style: asset.style || "Modern",
        source: asset.source,
        source_url: asset.source_url,
        thumbnail_url: asset.thumbnail_url || null,
        tags: asset.tags || [],
        polygon_count: asset.polygon_count || null,
        license: asset.license || "CC-BY",
        is_free: asset.is_free !== undefined ? asset.is_free : true,
        created_at: new Date().toISOString()
      };
      
      data.assets.push(newAsset);
      writeLocalDb(data);
      return newAsset;
    }
  },

  // --- Projects ---
  async getProjects(userId = 'dev-user-id') {
    if (supabase) {
      const { data, error } = await supabase.from('projects').select('*').eq('user_id', userId).order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    } else {
      const data = readLocalDb();
      return data.projects.filter(p => p.user_id === userId);
    }
  },

  async createProject(name, description, roomType, userId = 'dev-user-id') {
    if (supabase) {
      const newProj = { user_id: userId, name, description, room_type: roomType };
      const { data, error } = await supabase.from('projects').insert([newProj]).select();
      if (error) throw error;
      return data[0];
    } else {
      const data = readLocalDb();
      const newProj = {
        id: `proj-${Date.now()}`,
        user_id: userId,
        name,
        description,
        room_type: roomType,
        created_at: new Date().toISOString()
      };
      data.projects.push(newProj);
      writeLocalDb(data);
      return newProj;
    }
  },

  async deleteProject(projectId, userId = 'dev-user-id') {
    if (supabase) {
      const { error } = await supabase.from('projects').delete().eq('id', projectId).eq('user_id', userId);
      if (error) throw error;
      return true;
    } else {
      const data = readLocalDb();
      const initialLen = data.projects.length;
      data.projects = data.projects.filter(p => !(p.id === projectId && p.user_id === userId));
      data.project_assets = data.project_assets.filter(pa => pa.project_id !== projectId);
      
      if (data.projects.length < initialLen) {
        writeLocalDb(data);
        return true;
      }
      return false;
    }
  },

  // --- Project Assets (Bookmarks) ---
  async getProjectAssets(projectId) {
    if (supabase) {
      // In Supabase we run an inner join to fetch full asset details
      const { data, error } = await supabase
        .from('project_assets')
        .select(`
          added_at,
          notes,
          assets (*)
        `)
        .eq('project_id', projectId);
      
      if (error) throw error;
      
      return data.map(item => ({
        added_at: item.added_at,
        notes: item.notes,
        ...item.assets
      }));
    } else {
      const data = readLocalDb();
      const mappings = data.project_assets.filter(pa => pa.project_id === projectId);
      
      return mappings.map(m => {
        const asset = data.assets.find(a => a.id === m.asset_id);
        if (!asset) return null;
        return {
          added_at: m.added_at,
          notes: m.notes,
          ...asset
        };
      }).filter(Boolean);
    }
  },

  async addAssetToProject(projectId, asset, notes = "") {
    // Ensure the asset metadata is saved in the global assets database first
    const savedAsset = await this.addAsset(asset);

    if (supabase) {
      const { data, error } = await supabase
        .from('project_assets')
        .insert([{
          project_id: projectId,
          asset_id: savedAsset.id,
          notes
        }])
        .select();
      if (error) {
        // If already exists, just return it
        if (error.code === '23505') return { project_id: projectId, asset_id: savedAsset.id, notes };
        throw error;
      }
      return data[0];
    } else {
      const data = readLocalDb();
      const existing = data.project_assets.find(pa => pa.project_id === projectId && pa.asset_id === savedAsset.id);
      
      if (existing) {
        existing.notes = notes;
        writeLocalDb(data);
        return existing;
      }

      const mapping = {
        project_id: projectId,
        asset_id: savedAsset.id,
        notes,
        added_at: new Date().toISOString()
      };
      
      data.project_assets.push(mapping);
      writeLocalDb(data);
      return mapping;
    }
  },

  async removeAssetFromProject(projectId, assetId) {
    if (supabase) {
      const { error } = await supabase
        .from('project_assets')
        .delete()
        .eq('project_id', projectId)
        .eq('asset_id', assetId);
      if (error) throw error;
      return true;
    } else {
      const data = readLocalDb();
      const len = data.project_assets.length;
      data.project_assets = data.project_assets.filter(pa => !(pa.project_id === projectId && pa.asset_id === assetId));
      
      if (data.project_assets.length < len) {
        writeLocalDb(data);
        return true;
      }
      return false;
    }
  },

  // --- Search Cache ---
  async getSearchCache(queryHash) {
    if (supabase) {
      const { data, error } = await supabase
        .from('search_cache')
        .select('*')
        .eq('query_hash', queryHash)
        .maybeSingle();
      
      if (error) return null;
      if (!data) return null;
      
      // Check TTL (24 Hours)
      const expiry = new Date(data.created_at).getTime() + (data.ttl_hours * 60 * 60 * 1000);
      if (Date.now() > expiry) return null; // Cache expired
      
      return data;
    } else {
      const data = readLocalDb();
      const cached = data.search_cache.find(c => c.query_hash === queryHash);
      if (!cached) return null;
      
      const expiry = new Date(cached.created_at).getTime() + (cached.ttl_hours * 60 * 60 * 1000);
      if (Date.now() > expiry) return null;
      
      return cached;
    }
  },

  async saveSearchCache(queryHash, queryText, parsedIntent, results) {
    if (supabase) {
      const entry = {
        query_hash: queryHash,
        query_text: queryText,
        parsed_intent: parsedIntent,
        results: results,
        created_at: new Date().toISOString()
      };
      
      const { error } = await supabase.from('search_cache').upsert(entry);
      if (error) console.error("Database: Supabase cache save failed", error);
    } else {
      const data = readLocalDb();
      // Remove old cached entry if exists
      data.search_cache = data.search_cache.filter(c => c.query_hash !== queryHash);
      
      data.search_cache.push({
        query_hash: queryHash,
        query_text: queryText,
        parsed_intent: parsedIntent,
        results: results,
        created_at: new Date().toISOString(),
        ttl_hours: 24
      });
      writeLocalDb(data);
    }
  }
};

// Auto run init on load
init();

module.exports = db;
