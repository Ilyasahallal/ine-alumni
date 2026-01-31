import { useState, useMemo, useEffect } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge";
import {
  Search,
  MapPin,
  Building,
  Calendar,
  Filter,
  Clock,
  Edit,
  Trash,
  Eye,
  EyeOff,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext.jsx";
import { useAuth } from "../authentication/AuthenticationProvider";
import { getAllOffers, deleteOffer, toggleOfferVisibility } from "../../services/offer-service";
import { toast } from "sonner";



// API mapping helper - converts API response to UI format
const mapApiOfferToUi = (o) => {
  const type = (o.type || "").toLowerCase();
  const mappedType =
    type === "internship"
      ? "stage"
      : type === "job"
        ? "emploi"
        : type === "alternance"
          ? "alternance"
          : "autre";
  const customType = type === "benevolat" ? "Bénévolat" : o.customType || "";
  const posted = o.postedAt || new Date().toISOString();
  const isNew = (() => {
    try {
      const d = new Date(posted);
      return Date.now() - d.getTime() <= 7 * 24 * 60 * 60 * 1000;
    } catch {
      return false;
    }
  })();
  return {
    id: String(o.id),
    title: o.title,
    company: o.company,
    location: o.location,
    type: mappedType,
    customType,
    duration: o.duration || "",
    description: o.description || "",
    posted,
    isNew,
    isRemote: false,
    externalLink: o.link || null,
    createdByUserId: o.createdByUserId,
    createdByUserRole: o.createdByUserRole,
    isHidden: o.isHidden,
    __raw: o,
  };
};

/**
 * JobListing Component
 */
export function JobListing({ onJobSelect, onJobEdit }) {
  const { t } = useLanguage();
  const { auth } = useAuth(); // Get authenticated user info

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [showHidden, setShowHidden] = useState(false); // Toggle to show/hide hidden offers for admins

  // Data state
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /**
   * Fetch jobs from API on component mount
   */
  const fetchJobs = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAllOffers();
      setJobs((data || []).map(mapApiOfferToUi));
    } catch (e) {
      console.warn("API error:", e.message);
      setError("Erreur lors du chargement des offres");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  // Handle actions
  const handleDelete = async (id) => {
    try {
      await deleteOffer(id);
      toast.success("Offre supprimée avec succès");
      // Refresh list
      fetchJobs();
    } catch (err) {
      toast.error("Erreur lors de la suppression de l'offre");
    }
  };

  const handleToggleVisibility = async (id, currentStatus) => {
    try {
      await toggleOfferVisibility(id);
      toast.success(currentStatus ? "Offre publiée" : "Offre masquée");
      // Optimizaton: update local state instead of full refresh
      setJobs(prevJobs => prevJobs.map(job =>
        job.id === id ? { ...job, isHidden: !job.isHidden } : job
      ));
    } catch (err) {
      toast.error("Erreur lors du changement de visibilité");
    }
  };

  const canEdit = (job) => {
    if (!auth) return false;
    const isAdmin = auth.role === "ROLE_ADMIN" || auth.role === "ROLE_SUPER_ADMIN";
    const isOwner = job.createdByUserId && String(job.createdByUserId) === String(auth.id);
    return isAdmin || isOwner;
  };

  const canViewHidden = () => {
    if (!auth) return false;
    return auth.role === "ROLE_ADMIN" || auth.role === "ROLE_SUPER_ADMIN";
  }

  // Extract unique values for filter dropdowns
  const locations = [...new Set(jobs.map((job) => job.location))];

  /**
   * Filter jobs based on search term and selected filters
   */
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      // Filter out hidden jobs for non-owners/admins
      if (job.isHidden) {
        if (!canEdit(job) && !canViewHidden()) return false;
        // For owners/admins, respect the "Show Hidden" toggle if implemented, 
        // OR simply show them but transparent? 
        // Let's hide them by default unless "Show Hidden" is checked IF we implement that filter,
        // BUT standard behavior for owner is usually to see their own hidden items.
        // Let's show them but marked as hidden.
      }

      // If "showHidden" filter is implemented for general list, use it.
      // Current requirement: "filter out hidden offers in default view".
      // But owner should see them to unhide.

      const matchesSearch =
        job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (job.customType &&
          job.customType.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesType = typeFilter === "all" || job.type === typeFilter;
      const matchesLocation =
        locationFilter === "all" || job.location === locationFilter;

      return matchesSearch && matchesType && matchesLocation;
    });
  }, [jobs, searchTerm, typeFilter, locationFilter, auth]); // Re-filter when user changes

  /**
   * Format date for display in French locale
   */
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  /**
   * Get appropriate color scheme for job type badge
   */
  const getTypeColor = (type) => {
    switch (type) {
      case "stage":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "emploi":
        return "bg-green-50 text-green-700 border-green-200";
      case "alternance":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "autre":
        return "bg-orange-50 text-orange-700 border-orange-200";
      default:
        return "bg-gray-50 text-gray-700 border-gray-200";
    }
  };

  /**
   * Get display text for job type, handling custom types
   */
  const getTypeDisplayText = (job) => {
    if (job.type === "autre" && job.customType) {
      return job.customType;
    }
    return t(`type.${job.type}`);
  };

  /**
   * Format job description for display
   */
  const formatDescription = (description) => {
    return description.split("\n").map((paragraph, index) => {
      if (paragraph.startsWith("**") && paragraph.endsWith("**")) {
        return (
          <h4
            key={index}
            className="font-semibold text-gray-900 mt-4 mb-2 first:mt-0"
          >
            {paragraph.slice(2, -2)}
          </h4>
        );
      }
      if (paragraph.startsWith("•")) {
        return (
          <div key={index} className="flex items-start space-x-2 mb-1">
            <span className="text-blue-600 font-bold">•</span>
            <span className="text-gray-700 text-sm">{paragraph.slice(2)}</span>
          </div>
        );
      }
      if (paragraph.trim()) {
        return (
          <p key={index} className="mb-3 text-gray-700 text-sm">
            {paragraph}
          </p>
        );
      }
      return <br key={index} />;
    });
  };

  return (
    <div
      className="space-y-6 pb-8"
      style={{ fontFamily: "Open Sans, sans-serif" }}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1
          className="text-[22px] font-bold text-[#053A5F]"
          style={{ fontFamily: "Open Sans, sans-serif" }}
        >
          {t("jobs.title")}
        </h1>
        <Button
          variant="outline"
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center space-x-2 md:hidden border-[#3A7FC2] text-[#053A5F] hover:bg-[#E2F2FF]"
        >
          <Filter className="w-4 h-4" />
          <span>Filtrer</span>
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#3A7FC2] w-4 h-4" />
        <Input
          placeholder="Rechercher par titre, entreprise ou type..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 border-[#3A7FC2] focus:border-[#0C5F95] focus:ring-[#E2F2FF] bg-white"
          style={{ fontFamily: "Open Sans, sans-serif", fontSize: "14px" }}
        />
      </div>

      {/* Filters */}
      <div
        className={`grid grid-cols-1 md:grid-cols-3 gap-4 ${showFilters ? "block" : "hidden md:grid"}`}
      >
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="border-[#3A7FC2] focus:border-[#0C5F95] focus:ring-[#E2F2FF] bg-white">
            <SelectValue placeholder="Type d'offre" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            <SelectItem value="stage">{t("type.stage")}</SelectItem>
            <SelectItem value="alternance">{t("type.alternance")}</SelectItem>
            <SelectItem value="emploi">{t("type.emploi")}</SelectItem>
            <SelectItem value="autre">{t("type.autre")}</SelectItem>
          </SelectContent>
        </Select>

        <Select value={locationFilter} onValueChange={setLocationFilter}>
          <SelectTrigger className="border-[#3A7FC2] focus:border-[#0C5F95] focus:ring-[#E2F2FF] bg-white">
            <SelectValue placeholder="Localisation" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les lieux</SelectItem>
            {locations.map((location) => (
              <SelectItem key={location} value={location}>
                {location}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          onClick={() => {
            setSearchTerm("");
            setTypeFilter("all");
            setLocationFilter("all");
          }}
          className="border-[#3A7FC2] text-[#053A5F] hover:bg-[#E2F2FF] bg-white"
        >
          {t("common.reset")}
        </Button>
      </div>

      {/* Results Count */}
      <div
        className="text-sm text-[#3A7FC2]"
        style={{ fontFamily: "Open Sans, sans-serif", fontSize: "14px" }}
      >
        {loading
          ? "Chargement..."
          : error
            ? "Erreur de chargement"
            : `${filteredJobs.length} résultat(s)`}
      </div>

      {/* Job Cards */}
      <div className="space-y-6">
        {filteredJobs.length === 0 ? (
          <Card className="p-8 text-center bg-white border-[#3A7FC2] shadow-sm">
            <p
              className="text-[#053A5F]"
              style={{ fontFamily: "Open Sans, sans-serif", fontSize: "14px" }}
            >
              Aucune offre ne correspond à vos critères de recherche.
            </p>
          </Card>
        ) : (
          filteredJobs.map((job) => {
            const hasEditPermission = canEdit(job);

            return (
              <Card
                key={job.id}
                className={`bg-white border-2 border-[#0C5F95] shadow-md hover:shadow-lg transition-all duration-200 overflow-hidden ${job.isHidden ? 'opacity-70 border-dashed' : ''}`}
              >
                {/* Card Header */}
                <CardHeader className="pb-3 bg-gray-50 border-b border-gray-200">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <CardTitle
                            className="text-[18px] font-semibold text-[#053A5F]"
                            style={{ fontFamily: "Open Sans, sans-serif" }}
                          >
                            {job.title}
                          </CardTitle>
                        </div>

                        {job.isHidden && (
                          <Badge variant="outline" className="text-gray-500 border-gray-400 bg-gray-100">
                            Masquée
                          </Badge>
                        )}
                        {job.isNew && (
                          <Badge
                            variant="secondary"
                            className="bg-[#0C5F95] text-white border-[#0C5F95]"
                          >
                            {t("common.new")}
                          </Badge>
                        )}
                        {job.isRemote && (
                          <Badge
                            variant="outline"
                            className="border-[#3A7FC2] text-[#053A5F] bg-white"
                          >
                            {t("common.remote")}
                          </Badge>
                        )}
                      </div>

                      <div
                        className="flex items-center space-x-4 text-sm text-[#3A7FC2] flex-wrap gap-y-1"
                        style={{
                          fontFamily: "Open Sans, sans-serif",
                          fontSize: "14px",
                        }}
                      >
                        <div className="flex items-center space-x-1">
                          <Building className="w-4 h-4" />
                          <span>{job.company}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <MapPin className="w-4 h-4" />
                          <span>{job.location}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Clock className="w-4 h-4" />
                          <span>{job.duration}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Calendar className="w-4 h-4" />
                          <span>{formatDate(job.posted)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Badge
                        className={`${getTypeColor(job.type)} font-semibold border`}
                        style={{
                          fontFamily: "Open Sans, sans-serif",
                          fontSize: "14px",
                        }}
                      >
                        {getTypeDisplayText(job)}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="bg-white">
                  <div className="pt-3 space-y-2">
                    <div className="prose prose-sm max-w-none">
                      {formatDescription(job.description)}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-gray-100 justify-between items-center">
                      <div className="flex gap-2 w-full sm:w-auto">
                        {job.externalLink && (
                          <Button
                            variant="outline"
                            onClick={() =>
                              window.open(job.externalLink, "_blank")
                            }
                            className="border-[#3A7FC2] text-[#053A5F] hover:bg-[#E2F2FF] flex-1 sm:flex-none"
                            style={{
                              fontFamily: "Open Sans, sans-serif",
                              fontSize: "14px",
                            }}
                          >
                            Voir l'offre originale
                          </Button>
                        )}
                      </div>

                      {/* Admin/Owner Buttons */}
                      {hasEditPermission && (
                        <div className="flex gap-2 w-full sm:w-auto md:ml-auto">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleVisibility(job.id, job.isHidden)}
                            title={job.isHidden ? "Publier l'offre" : "Masquer l'offre"}
                          >
                            {job.isHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onJobEdit(job.__raw)}
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4 text-blue-600" />
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (window.confirm("Êtes-vous sûr de vouloir supprimer cette offre ? Cette action est irréversible.")) {
                                handleDelete(job.id);
                              }
                            }}
                            title="Supprimer"
                          >
                            <Trash className="w-4 h-4 text-red-600" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
