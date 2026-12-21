using Printmedia.DTOs.Auth;

namespace Printmedia.Services;

public static class PermissionKeys
{
    public const string View = "view";
    public const string Create = "create";
    public const string Edit = "edit";
    public const string Delete = "delete";
    public const string Cancel = "cancel";
    public const string Approve = "approve";
    public const string Finalize = "finalize";
    public const string Post = "post";
    public const string Reverse = "reverse";
    public const string Print = "print";
    public const string Download = "download";
    public const string Export = "export";
    public const string ManageSettings = "manageSettings";
    public const string ManageCompanies = "manageCompanies";
    public const string ManageBranches = "manageBranches";
    public const string ViewInternalCommercials = "viewInternalCommercials";
    public const string ViewPayroll = "viewPayroll";
    public const string ManageBranding = "manageBranding";
    public const string ManageSignatures = "manageSignatures";

    public static readonly IReadOnlyList<(string Key, string Description)> All =
    [
        (View, "View records and reports"),
        (Create, "Create new records"),
        (Edit, "Edit draft or active records"),
        (Delete, "Delete permitted records"),
        (Cancel, "Cancel orders, ROs, or bills"),
        (Approve, "Approve leave and workflow requests"),
        (Finalize, "Finalize invoices and documents"),
        (Post, "Post accounting vouchers"),
        (Reverse, "Reverse posted vouchers or receipts"),
        (Print, "Print documents"),
        (Download, "Download PDFs and attachments"),
        (Export, "Export CSV/Excel reports"),
        (ManageSettings, "Manage system and document settings"),
        (ManageCompanies, "Create and manage companies"),
        (ManageBranches, "Create and manage company branches"),
        (ViewInternalCommercials, "View internal rates and commissions"),
        (ViewPayroll, "View and manage payroll data"),
        (ManageBranding, "Manage company branding and logos"),
        (ManageSignatures, "Manage authorized signatures")
    ];
}

public static class PermissionMatrixMapper
{
    public static PermissionsResponseDto ToResponse(string role, IReadOnlyList<string> permissions)
    {
        var set = new HashSet<string>(permissions, StringComparer.OrdinalIgnoreCase);
        bool Has(string key) => set.Contains(key) || set.Contains("*");

        return new PermissionsResponseDto
        {
            Role = role,
            View = Has(PermissionKeys.View) || permissions.Count > 0,
            Create = Has(PermissionKeys.Create),
            Edit = Has(PermissionKeys.Edit),
            Delete = Has(PermissionKeys.Delete),
            Cancel = Has(PermissionKeys.Cancel),
            Approve = Has(PermissionKeys.Approve),
            Finalize = Has(PermissionKeys.Finalize),
            Post = Has(PermissionKeys.Post),
            Reverse = Has(PermissionKeys.Reverse),
            Print = Has(PermissionKeys.Print),
            Download = Has(PermissionKeys.Download),
            Export = Has(PermissionKeys.Export),
            ManageSettings = Has(PermissionKeys.ManageSettings),
            ManageCompanies = Has(PermissionKeys.ManageCompanies),
            ManageBranches = Has(PermissionKeys.ManageBranches),
            ViewInternalCommercials = Has(PermissionKeys.ViewInternalCommercials),
            ViewPayroll = Has(PermissionKeys.ViewPayroll),
            ManageBranding = Has(PermissionKeys.ManageBranding),
            ManageSignatures = Has(PermissionKeys.ManageSignatures),
            Permissions = permissions
        };
    }
}
