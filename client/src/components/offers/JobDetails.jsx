import { useState, useEffect } from "react";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge.jsx";
import {
  ArrowLeft,
  MapPin,
  Building,
  Calendar,
  ExternalLink,
  Clock,
  Edit,
  Trash,
  Eye,
  EyeOff,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext.jsx";
import { useAuth } from "../authentication/AuthenticationProvider";
import { deleteOffer, toggleOfferVisibility } from "../../services/offer-service";
import { toast } from "sonner";

const mockJobs = {
  1: {
    id: "1",
    title: "Stage Développeur Frontend",
    company: "TechCorp",
    location: "Paris, France",
    type: "stage",
    customType: "",
    duration: "6 mois",
    description: `Rejoignez notre équipe de développement frontend pour travailler sur des projets innovants utilisant React et TypeScript.

**Responsabilités:**
• Développer des interfaces utilisateur modernes et responsive
• Collaborer avec l'équipe UX/UI pour implémenter des designs
• Participer aux revues de code et aux réunions d'équipe
• Maintenir et améliorer les applications existantes

**Compétences requises:**
• Maîtrise de JavaScript/TypeScript
• Expérience avec React et ses écosystèmes
• Connaissance de HTML5, CSS3 et Tailwind CSS
• Familiarité avec Git et les workflows collaboratifs

**Ce que nous offrons:**
• Environnement de travail stimulant et collaboratif
• Mentorat par des développeurs expérimentés
• Possibilité de télétravail hybride
• Compensation attractive`,
    posted: "2025-01-15",
    isNew: true,
    isRemote: false,
    externalLink: "https://techcorp.com/careers/frontend-intern",
  }
};

/**
 * JobDetails Component
 */
export function JobDetails({ job: jobProp, onBack, onEdit }) {
  const { t } = useLanguage();
  const { auth } = useAuth();

  // Local state to handle updates like visibility toggle immediately
  const [currentJob, setCurrentJob] = useState(jobProp || mockJobs["1"]);

  useEffect(() => {
    if (jobProp) setCurrentJob(jobProp);
  }, [jobProp]);

  // Permission check
  const canEdit = () => {
    if (!auth) return false;
    const isAdmin = auth.role === "ROLE_ADMIN" || auth.role === "ROLE_SUPER_ADMIN";
    const isOwner = currentJob.createdByUserId && String(currentJob.createdByUserId) === String(auth.id);
    return isAdmin || isOwner;
  };

  const handleDelete = async () => {
    try {
      if (window.confirm("Êtes-vous sûr de vouloir supprimer cette offre ?")) {
        await deleteOffer(currentJob.id);
        toast.success("Offre supprimée avec succès");
        onBack(); // Return to list
      }
    } catch (err) {
      toast.error("Erreur lors de la suppression de l'offre");
    }
  };

  const handleToggleVisibility = async () => {
    try {
      await toggleOfferVisibility(currentJob.id);
      const newStatus = !currentJob.isHidden;
      setCurrentJob(prev => ({ ...prev, isHidden: newStatus }));
      toast.success(newStatus ? "Offre masquée" : "Offre publiée");
    } catch (err) {
      toast.error("Erreur lors du changement de visibilité");
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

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

  const getTypeDisplayText = () => {
    if (currentJob.type === "autre" && currentJob.customType) {
      return currentJob.customType;
    }
    return t(`type.${currentJob.type}`);
  };

  const formatDescription = (description) => {
    if (!description) return null;
    return description.split("\n").map((paragraph, index) => {
      if (paragraph.startsWith("**") && paragraph.endsWith("**")) {
        return (
          <h3
            key={index}
            className="font-semibold text-[#053A5F] mt-6 mb-3 first:mt-0 text-lg"
          >
            {paragraph.slice(2, -2)}
          </h3>
        );
      }
      if (paragraph.startsWith("•")) {
        return (
          <div key={index} className="flex items-start space-x-2 mb-2">
            <span className="text-[#0C5F95] font-bold">•</span>
            <span className="text-gray-700">{paragraph.slice(2)}</span>
          </div>
        );
      }
      if (paragraph.trim()) {
        return (
          <p key={index} className="mb-4 text-gray-700 leading-relaxed">
            {paragraph}
          </p>
        );
      }
      return <br key={index} />;
    });
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Back Button */}
      <Button
        variant="outline"
        onClick={onBack}
        className="flex items-center space-x-2 border-[#3A7FC2] text-[#053A5F] hover:bg-[#E2F2FF] bg-white"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour aux offres</span>
      </Button>

      {/* Job Header Card */}
      <Card className="bg-white border-2 border-[#0C5F95] shadow-md">
        <CardHeader className="bg-gray-50 border-b border-gray-200">
          <div className="flex flex-col lg:flex-row justify-between items-start gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <CardTitle
                  className="text-2xl text-[#053A5F] font-bold"
                  style={{ fontFamily: "Open Sans, sans-serif" }}
                >
                  {currentJob.title}
                </CardTitle>
                {currentJob.isHidden && (
                  <Badge variant="outline" className="text-gray-500 border-gray-400 bg-gray-100">
                    Masquée
                  </Badge>
                )}
                {currentJob.isNew && (
                  <Badge
                    variant="secondary"
                    className="bg-[#0C5F95] text-white border-[#0C5F95]"
                  >
                    {t("common.new")}
                  </Badge>
                )}
                {currentJob.isRemote && (
                  <Badge
                    variant="outline"
                    className="border-[#3A7FC2] text-[#053A5F] bg-white"
                  >
                    {t("common.remote")}
                  </Badge>
                )}
              </div>

              {/* Job metadata */}
              <div
                className="flex flex-col sm:flex-row gap-4 text-[#3A7FC2] flex-wrap"
                style={{ fontFamily: "Open Sans, sans-serif" }}
              >
                <div className="flex items-center space-x-2">
                  <Building className="w-4 h-4" />
                  <span className="font-medium">{currentJob.company}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4" />
                  <span>{currentJob.location}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4" />
                  <span>{currentJob.duration}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4" />
                  <span>{formatDate(currentJob.posted || currentJob.postedAt)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Badge
                className={`${getTypeColor(currentJob.type)} font-semibold border text-center`}
                style={{ fontFamily: "Open Sans, sans-serif" }}
              >
                {getTypeDisplayText()}
              </Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Job Description Card */}
      <Card className="bg-white border-2 border-[#0C5F95] shadow-md">
        <CardHeader className="bg-gray-50 border-b border-gray-200">
          <CardTitle
            className="text-xl text-[#053A5F] font-semibold"
            style={{ fontFamily: "Open Sans, sans-serif" }}
          >
            {t("job.description")}
          </CardTitle>
        </CardHeader>
        <CardContent className="bg-white p-6">
          <div className="prose prose-sm max-w-none">
            {formatDescription(currentJob.description)}
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons Card */}
      <Card className="bg-white border-2 border-[#0C5F95] shadow-md">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">

            <div className="flex gap-4 w-full sm:w-auto">
              {(currentJob.externalLink || currentJob.link) && (
                <Button
                  variant="outline"
                  onClick={() =>
                    window.open(currentJob.externalLink || currentJob.link, "_blank")
                  }
                  className="flex items-center space-x-2 border-[#3A7FC2] text-[#053A5F] hover:bg-[#E2F2FF] bg-white flex-1 sm:flex-none"
                  style={{ fontFamily: "Open Sans, sans-serif" }}
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Voir l'offre originale</span>
                </Button>
              )}
            </div>

            {/* Edit/Delete Buttons */}
            {canEdit() && (
              <div className="flex gap-2 w-full sm:w-auto mt-4 sm:mt-0">
                <Button
                  variant="outline"
                  onClick={handleToggleVisibility}
                  title={currentJob.isHidden ? "Publier" : "Masquer"}
                  className="border-[#3A7FC2] text-[#053A5F] hover:bg-[#E2F2FF]"
                >
                  {currentJob.isHidden ? <Eye className="w-4 h-4 mr-2" /> : <EyeOff className="w-4 h-4 mr-2" />}
                  {currentJob.isHidden ? "Publier" : "Masquer"}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => onEdit(currentJob.__raw || currentJob)}
                  className="border-[#3A7FC2] text-blue-600 hover:bg-[#E2F2FF]"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Modifier
                </Button>

                <Button
                  variant="outline"
                  onClick={handleDelete}
                  className="border-red-200 text-red-600 hover:bg-red-50"
                >
                  <Trash className="w-4 h-4 mr-2" />
                  Supprimer
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
