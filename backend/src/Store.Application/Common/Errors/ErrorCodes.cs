namespace Store.Application.Common.Errors;

/// <summary>Every error code the API returns (contracts/api.md "Error shape").</summary>
public static class ErrorCodes
{
    public const string ValidationFailed = "validationFailed";
    public const string Unauthorized = "unauthorized";
    public const string InvalidCredentials = "invalidCredentials";
    public const string InvalidRefreshToken = "invalidRefreshToken";
    public const string Forbidden = "forbidden";
    public const string NotFound = "notFound";
    public const string CategoryNotFound = "categoryNotFound";
    public const string ProductNotFound = "productNotFound";
    public const string MethodNotAllowed = "methodNotAllowed";
    public const string EmailAlreadyExists = "emailAlreadyExists";
    public const string UnsupportedMediaType = "unsupportedMediaType";
    public const string RequestFailed = "requestFailed";
    public const string InternalError = "internalError";

    // 003 shopping (research R11)
    public const string CartEmpty = "cartEmpty";
    public const string MaxQuantityExceeded = "maxQuantityExceeded";
    public const string CartItemNotFound = "cartItemNotFound";
    public const string VariantNotFound = "variantNotFound";
    public const string OrderNotFound = "orderNotFound";
    public const string InsufficientStock = "insufficientStock";
    public const string CartFull = "cartFull";
    public const string CartChanged = "cartChanged";
    public const string CheckoutConflict = "checkoutConflict";
    public const string OrderCannotBeCancelled = "orderCannotBeCancelled";
    public const string OrderConflict = "orderConflict";

    // 004 admin (research R14)
    public const string SlugAlreadyExists = "slugAlreadyExists";
    public const string ProductNotReady = "productNotReady";
    public const string VariantAlreadyExists = "variantAlreadyExists";
    public const string StockChanged = "stockChanged";
    public const string VariantInUse = "variantInUse";
    public const string InvalidImage = "invalidImage";
    public const string ImageNotFound = "imageNotFound";
    public const string ImageConflict = "imageConflict";
    public const string CategoryInUse = "categoryInUse";
    public const string InvalidStatusTransition = "invalidStatusTransition";
}
